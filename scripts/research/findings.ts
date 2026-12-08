import {
	isRecord,
	isResearchLanguage,
	readDoi,
	readFiniteNumber,
	readNonEmptyString,
	readStringArray,
	type ResearchFindings,
	type ResearchLanguage,
	type ResearchPaper,
	type ResearchQueryResult,
	type ResearchTopicFindings,
} from "./types";

function fail(message: string): never {
	throw new Error(`Invalid research findings: ${message}`);
}

/** Validates the paper shape written by the scan (not an OpenAlex work). */
function parseStoredPaper(value: unknown): ResearchPaper | null {
	if (!isRecord(value)) {
		return null;
	}
	const id = readNonEmptyString(value.id);
	const title = readNonEmptyString(value.title);
	if (!id || !title) {
		return null;
	}
	const doi = readDoi(value.doi);
	const year = readFiniteNumber(value.year);
	const citedByCount = readFiniteNumber(value.citedByCount);

	return {
		id,
		doi,
		title,
		url: readNonEmptyString(value.url) ?? (doi ? `https://doi.org/${doi}` : id),
		publishedOn: readNonEmptyString(value.publishedOn),
		year: year === null ? null : Math.trunc(year),
		language: readNonEmptyString(value.language),
		type: readNonEmptyString(value.type),
		citedByCount: citedByCount === null ? 0 : Math.trunc(citedByCount),
		authors: readStringArray(value.authors) ?? [],
		venue: readNonEmptyString(value.venue),
		abstract: typeof value.abstract === "string" ? value.abstract : "",
	};
}

function parseQuery(value: unknown, topicId: string): ResearchQueryResult {
	if (!isRecord(value)) {
		fail(`topic "${topicId}" has a non-object query result`);
	}
	if (!isResearchLanguage(value.language)) {
		fail(`topic "${topicId}" has an unsupported query language`);
	}
	const query = readNonEmptyString(value.query);
	if (!query) {
		fail(`topic "${topicId}" has a query result without a query string`);
	}
	if (!Array.isArray(value.papers)) {
		fail(`topic "${topicId}" has a query result without a papers array`);
	}

	const papers = [];
	for (const [index, rawPaper] of value.papers.entries()) {
		const paper = parseStoredPaper(rawPaper);
		if (!paper) {
			fail(`topic "${topicId}" has an invalid paper at index ${index}`);
		}
		papers.push(paper);
	}

	const total = readFiniteNumber(value.total);
	return {
		language: value.language,
		query,
		total: total === null ? papers.length : Math.trunc(total),
		costUsd: readFiniteNumber(value.costUsd),
		papers,
	};
}

function parseTopic(value: unknown, index: number): ResearchTopicFindings {
	if (!isRecord(value)) {
		fail(`topics[${index}] must be an object`);
	}
	const topicId = readNonEmptyString(value.topicId);
	const label = readNonEmptyString(value.label);
	if (!topicId || !label) {
		fail(`topics[${index}] needs topicId and label`);
	}
	const assumptions = readStringArray(value.assumptions);
	const codePaths = readStringArray(value.codePaths);
	if (!assumptions || !codePaths) {
		fail(`topic "${topicId}" needs assumptions and codePaths arrays`);
	}
	if (!Array.isArray(value.queries)) {
		fail(`topic "${topicId}" needs a queries array`);
	}

	return {
		topicId,
		label,
		assumptions,
		codePaths,
		queries: value.queries.map((query) => parseQuery(query, topicId)),
	};
}

/** Validates the JSON written by `research-scan.ts` before the triage step uses it. */
export function parseResearchFindings(value: unknown): ResearchFindings {
	if (!isRecord(value)) {
		fail("expected a JSON object");
	}
	if (value.version !== 1) {
		fail("`version` must be 1");
	}
	const generatedAt = readNonEmptyString(value.generatedAt);
	const since = readNonEmptyString(value.since);
	if (!generatedAt || !since) {
		fail("`generatedAt` and `since` are required");
	}
	if (!Array.isArray(value.languages) || value.languages.length === 0) {
		fail("`languages` must be a non-empty array");
	}
	const languages: ResearchLanguage[] = [];
	for (const rawLanguage of value.languages) {
		if (!isResearchLanguage(rawLanguage)) {
			fail(`unsupported language ${JSON.stringify(rawLanguage)}`);
		}
		languages.push(rawLanguage);
	}
	if (!Array.isArray(value.topics) || value.topics.length === 0) {
		fail("`topics` must be a non-empty array");
	}

	return {
		version: 1,
		generatedAt,
		since,
		languages,
		topics: value.topics.map((topic, index) => parseTopic(topic, index)),
	};
}
