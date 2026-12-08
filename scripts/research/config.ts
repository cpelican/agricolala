import {
	isResearchLanguage,
	isRecord,
	readNonEmptyString,
	readStringArray,
	RESEARCH_LANGUAGES,
	type ResearchConfig,
	type ResearchLanguage,
	type ResearchTopic,
} from "./types";

const TOPIC_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(message: string): never {
	throw new Error(`Invalid research config: ${message}`);
}

function parseLanguageList(value: unknown): ResearchLanguage[] {
	if (!Array.isArray(value) || value.length === 0) {
		fail("`languages` must be a non-empty array");
	}
	const languages: ResearchLanguage[] = [];
	for (const item of value) {
		if (!isResearchLanguage(item)) {
			fail(
				`unsupported language ${JSON.stringify(item)} (use ${RESEARCH_LANGUAGES.join(", ")})`,
			);
		}
		if (languages.includes(item)) {
			fail(`duplicate language ${item}`);
		}
		languages.push(item);
	}
	return languages;
}

function parseQueries(
	value: unknown,
	topicId: string,
): Record<ResearchLanguage, string> {
	if (!isRecord(value)) {
		fail(`topic "${topicId}" needs a \`queries\` object`);
	}
	const unknownKeys = Object.keys(value).filter(
		(key) => !isResearchLanguage(key),
	);
	if (unknownKeys.length > 0) {
		fail(
			`topic "${topicId}" has unsupported query languages: ${unknownKeys.join(", ")}`,
		);
	}

	return {
		en: requireQuery(value, "en", topicId),
		zh: requireQuery(value, "zh", topicId),
		fr: requireQuery(value, "fr", topicId),
		it: requireQuery(value, "it", topicId),
		es: requireQuery(value, "es", topicId),
	};
}

function requireQuery(
	queries: Record<string, unknown>,
	language: ResearchLanguage,
	topicId: string,
): string {
	const query = readNonEmptyString(queries[language]);
	if (!query) {
		fail(`topic "${topicId}" is missing the ${language} query`);
	}
	return query;
}

function parseTopic(value: unknown, index: number): ResearchTopic {
	if (!isRecord(value)) {
		fail(`topics[${index}] must be an object`);
	}
	const id = readNonEmptyString(value.id);
	if (!id || !TOPIC_ID_PATTERN.test(id)) {
		fail(`topics[${index}].id must be kebab-case`);
	}
	const label = readNonEmptyString(value.label);
	if (!label) {
		fail(`topic "${id}" needs a label`);
	}
	const assumptions = readStringArray(value.assumptions);
	if (!assumptions || assumptions.length === 0) {
		fail(`topic "${id}" needs at least one assumption`);
	}
	const codePaths = readStringArray(value.codePaths);
	if (!codePaths || codePaths.length === 0) {
		fail(`topic "${id}" needs at least one code path`);
	}

	return {
		id,
		label,
		assumptions,
		codePaths,
		queries: parseQueries(value.queries, id),
	};
}

/**
 * Validates the checked-in research config. Kept separate from the scan so a malformed
 * edit fails in CI with a readable message instead of producing half-empty searches.
 */
export function parseResearchConfig(value: unknown): ResearchConfig {
	if (!isRecord(value)) {
		fail("expected a JSON object");
	}
	if (value.version !== 1) {
		fail("`version` must be 1");
	}

	const languages = parseLanguageList(value.languages);
	if (!Array.isArray(value.topics) || value.topics.length === 0) {
		fail("`topics` must be a non-empty array");
	}

	const topics: ResearchTopic[] = [];
	const seenIds = new Set<string>();
	for (const [index, rawTopic] of value.topics.entries()) {
		const topic = parseTopic(rawTopic, index);
		if (seenIds.has(topic.id)) {
			fail(`duplicate topic id "${topic.id}"`);
		}
		seenIds.add(topic.id);
		topics.push(topic);
	}

	return { version: 1, languages, topics };
}
