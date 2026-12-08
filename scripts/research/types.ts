// Shared shapes for the monthly research scan. The scan reads a checked-in config,
// queries OpenAlex in five languages and writes a findings JSON file that the triage
// step (and the research-triage skill) can read without touching the network again.

export const RESEARCH_LANGUAGES = ["en", "zh", "fr", "it", "es"] as const;
export type ResearchLanguage = (typeof RESEARCH_LANGUAGES)[number];

export const TRIAGE_CONFIDENCES = ["high", "medium", "low"] as const;
export type TriageConfidence = (typeof TRIAGE_CONFIDENCES)[number];

// "noise" is only a verdict from the model: it never becomes an issue.
export const TRIAGE_VERDICTS = [
	"contradiction",
	"feature",
	"regulatory",
	"noise",
] as const;
export type TriageVerdict = (typeof TRIAGE_VERDICTS)[number];
export type TriageKind = Exclude<TriageVerdict, "noise">;

export type ResearchTopic = {
	id: string;
	label: string;
	assumptions: string[];
	codePaths: string[];
	queries: Record<ResearchLanguage, string>;
};

export type ResearchConfig = {
	version: 1;
	languages: ResearchLanguage[];
	topics: ResearchTopic[];
};

export type ResearchPaper = {
	id: string;
	doi: string | null;
	title: string;
	url: string;
	publishedOn: string | null;
	year: number | null;
	language: string | null;
	type: string | null;
	citedByCount: number;
	authors: string[];
	venue: string | null;
	abstract: string;
};

export type ResearchQueryResult = {
	language: ResearchLanguage;
	query: string;
	total: number;
	costUsd: number | null;
	papers: ResearchPaper[];
};

export type ResearchTopicFindings = {
	topicId: string;
	label: string;
	assumptions: string[];
	codePaths: string[];
	queries: ResearchQueryResult[];
};

export type ResearchFindings = {
	version: 1;
	generatedAt: string;
	since: string;
	languages: ResearchLanguage[];
	topics: ResearchTopicFindings[];
};

export type TriageFinding = {
	topicId: string;
	kind: TriageKind;
	confidence: TriageConfidence;
	title: string;
	summary: string;
	evidence: string;
	affectedAssumptions: string[];
	codePaths: string[];
	suggestedAction: string;
	paperIds: string[];
};

export type TriagePlan = {
	generatedAt: string;
	model: string;
	findings: TriageFinding[];
};

export function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isResearchLanguage(value: unknown): value is ResearchLanguage {
	return (
		typeof value === "string" &&
		RESEARCH_LANGUAGES.some((language) => language === value)
	);
}

export function isTriageConfidence(value: unknown): value is TriageConfidence {
	return (
		typeof value === "string" &&
		TRIAGE_CONFIDENCES.some((confidence) => confidence === value)
	);
}

export function isTriageVerdict(value: unknown): value is TriageVerdict {
	return (
		typeof value === "string" &&
		TRIAGE_VERDICTS.some((verdict) => verdict === value)
	);
}

/** Reads an array of non-empty strings, or returns null when any item is invalid. */
export function readStringArray(value: unknown): string[] | null {
	if (!Array.isArray(value)) {
		return null;
	}
	const result: string[] = [];
	for (const item of value) {
		if (typeof item !== "string" || item.trim() === "") {
			return null;
		}
		result.push(item.trim());
	}
	return result;
}

/** Reads a required, non-empty string, or returns null. */
export function readNonEmptyString(value: unknown): string | null {
	if (typeof value !== "string") {
		return null;
	}
	const trimmed = value.trim();
	return trimmed === "" ? null : trimmed;
}

/** Reads a finite number, or returns null. */
export function readFiniteNumber(value: unknown): number | null {
	return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Reads an OpenAlex DOI/URL into a bare DOI, or returns null. */
export function readDoi(value: unknown): string | null {
	const raw = readNonEmptyString(value);
	if (!raw) {
		return null;
	}
	return raw.replace(/^https?:\/\/doi\.org\//i, "");
}

/** Narrows one OpenAlex work (already parsed from JSON) into our paper shape. */
export function readResearchPaper(value: unknown): ResearchPaper | null {
	if (!isRecord(value)) {
		return null;
	}
	const id = readNonEmptyString(value.id);
	const title = readNonEmptyString(value.display_name);
	if (!id || !title) {
		return null;
	}

	const doi = readDoi(value.doi);
	const primaryLocation = isRecord(value.primary_location)
		? value.primary_location
		: null;
	const source =
		primaryLocation && isRecord(primaryLocation.source)
			? primaryLocation.source
			: null;
	const venue = source ? readNonEmptyString(source.display_name) : null;

	const authors: string[] = [];
	if (Array.isArray(value.authorships)) {
		for (const authorship of value.authorships) {
			if (!isRecord(authorship) || !isRecord(authorship.author)) {
				continue;
			}
			const name = readNonEmptyString(authorship.author.display_name);
			if (name) {
				authors.push(name);
			}
		}
	}

	const year = readFiniteNumber(value.publication_year);
	const citedByCount = readFiniteNumber(value.cited_by_count);

	return {
		id,
		doi,
		title,
		url: doi ? `https://doi.org/${doi}` : id,
		publishedOn: readNonEmptyString(value.publication_date),
		year: year === null ? null : Math.trunc(year),
		language: readNonEmptyString(value.language),
		type: readNonEmptyString(value.type),
		citedByCount: citedByCount === null ? 0 : Math.trunc(citedByCount),
		authors,
		venue,
		abstract: reconstructAbstract(value.abstract_inverted_index),
	};
}

/** Short stable id for prompts and issue bodies (OpenAlex W-id, or the raw id). */
export function shortPaperId(paper: ResearchPaper): string {
	const match = paper.id.match(/(W\d+)$/);
	return match ? match[1] : paper.id;
}

/** Rebuilds an abstract from OpenAlex's { word: [positions] } index. */
export function reconstructAbstract(value: unknown): string {
	if (!isRecord(value)) {
		return "";
	}

	const positioned: Array<{ word: string; position: number }> = [];
	for (const [word, rawPositions] of Object.entries(value)) {
		if (!Array.isArray(rawPositions)) {
			continue;
		}
		for (const rawPosition of rawPositions) {
			const position = readFiniteNumber(rawPosition);
			if (position !== null && Number.isInteger(position) && position >= 0) {
				positioned.push({ word, position });
			}
		}
	}
	if (positioned.length === 0) {
		return "";
	}

	const maxPosition = Math.max(...positioned.map(({ position }) => position));
	if (maxPosition > 5000) {
		return "";
	}

	const words = new Array<string>(maxPosition + 1).fill("");
	for (const { word, position } of positioned) {
		words[position] = word;
	}
	return words
		.filter((word) => word !== "")
		.join(" ")
		.slice(0, 1200);
}
