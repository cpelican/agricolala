import {
	isRecord,
	readFiniteNumber,
	readNonEmptyString,
	readResearchPaper,
	type ResearchLanguage,
	type ResearchPaper,
	type ResearchQueryResult,
} from "./types";

const OPENALEX_WORKS_URL = "https://api.openalex.org/works";

const SELECT_FIELDS = [
	"id",
	"doi",
	"display_name",
	"publication_date",
	"publication_year",
	"language",
	"type",
	"cited_by_count",
	"authorships",
	"primary_location",
	"abstract_inverted_index",
].join(",");

export type OpenAlexQueryRequest = {
	query: string;
	language: ResearchLanguage;
	since: string;
	perPage: number;
	apiKey?: string;
	email?: string;
};

/** Only one page of the most recent papers per topic/language: enough to triage monthly. */
export function buildOpenAlexUrl(request: OpenAlexQueryRequest): string {
	const params = new URLSearchParams();
	params.set("search", request.query);
	params.set(
		"filter",
		[
			`from_publication_date:${request.since}`,
			`language:${request.language}`,
			"type:article|review",
			"is_retracted:false",
		].join(","),
	);
	params.set("sort", "publication_date:desc");
	params.set("per-page", String(request.perPage));
	params.set("select", SELECT_FIELDS);
	if (request.email) {
		params.set("mailto", request.email);
	}
	if (request.apiKey) {
		params.set("api_key", request.apiKey);
	}
	return `${OPENALEX_WORKS_URL}?${params.toString()}`;
}

/** Removes duplicate works (same DOI, or same OpenAlex id) while keeping the order. */
export function dedupePapers(papers: ResearchPaper[]): ResearchPaper[] {
	const seen = new Set<string>();
	const result: ResearchPaper[] = [];
	for (const paper of papers) {
		const key = paper.doi ? `doi:${paper.doi.toLowerCase()}` : `id:${paper.id}`;
		if (seen.has(key)) {
			continue;
		}
		seen.add(key);
		result.push(paper);
	}
	return result;
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

function responseSnippet(text: string): string {
	const compact = text.replace(/\s+/g, " ").trim();
	return compact.length > 300 ? `${compact.slice(0, 300)}…` : compact;
}

/**
 * Queries OpenAlex for one topic/language. Retries 429/5xx/network errors; a 4xx (e.g. a
 * malformed filter) fails immediately so the workflow log points at the actual cause.
 */
export async function fetchOpenAlexQuery(
	request: OpenAlexQueryRequest,
	fetchImpl: typeof fetch = fetch,
): Promise<ResearchQueryResult> {
	const url = buildOpenAlexUrl(request);
	let lastError: Error | null = null;

	for (let attempt = 1; attempt <= 3; attempt += 1) {
		try {
			const response = await fetchImpl(url, {
				headers: { Accept: "application/json" },
				signal: AbortSignal.timeout(20_000),
			});
			if (!response.ok) {
				const body = await response.text();
				const retryable = response.status === 429 || response.status >= 500;
				const error = new Error(
					`OpenAlex ${response.status} for ${request.language}: ${responseSnippet(body)}`,
				);
				if (!retryable) {
					throw error;
				}
				lastError = error;
			} else {
				const payload: unknown = await response.json();
				if (!isRecord(payload) || !Array.isArray(payload.results)) {
					throw new Error(
						`OpenAlex returned an unexpected payload for ${request.language}`,
					);
				}
				const meta = isRecord(payload.meta) ? payload.meta : null;
				const papers: ResearchPaper[] = [];
				for (const rawWork of payload.results) {
					const paper = readResearchPaper(rawWork);
					if (paper) {
						papers.push(paper);
					}
				}
				return {
					language: request.language,
					query: request.query,
					total: readFiniteNumber(meta?.count) ?? papers.length,
					costUsd: readFiniteNumber(meta?.cost_usd),
					papers: dedupePapers(papers),
				};
			}
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			const statusMatch = lastError.message.match(/OpenAlex (\d{3})/);
			const status = statusMatch ? Number(statusMatch[1]) : 0;
			const retryable =
				status === 0 || status === 429 || (status >= 500 && status < 600);
			if (!retryable || attempt === 3) {
				throw lastError;
			}
		}
		await wait(500 * attempt);
	}

	throw lastError ?? new Error("OpenAlex request failed");
}

/** The free anonymous budget is shared per IP; a free key raises it and makes runs stable. */
export function openAlexApiKey(): string | undefined {
	return readNonEmptyString(process.env.OPENALEX_API_KEY) ?? undefined;
}

export function openAlexEmail(): string | undefined {
	return readNonEmptyString(process.env.OPENALEX_EMAIL) ?? undefined;
}
