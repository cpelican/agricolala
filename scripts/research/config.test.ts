import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseResearchConfig } from "./config";
import { RESEARCH_LANGUAGES } from "./types";

function readCheckedInConfig(): unknown {
	return JSON.parse(
		readFileSync(join(process.cwd(), "scripts/research-config.json"), "utf8"),
	) as unknown;
}

describe("parseResearchConfig", () => {
	it("parses the checked-in config with all five languages", () => {
		const config = parseResearchConfig(readCheckedInConfig());

		expect(config.languages).toEqual(["en", "zh", "fr", "it", "es"]);
		expect(config.topics.length).toBeGreaterThanOrEqual(8);
		for (const topic of config.topics) {
			expect(topic.assumptions.length).toBeGreaterThan(0);
			expect(topic.codePaths.length).toBeGreaterThan(0);
			for (const language of RESEARCH_LANGUAGES) {
				expect(topic.queries[language].length).toBeGreaterThan(0);
			}
		}
	});

	it("rejects a topic missing a language query", () => {
		const config = parseResearchConfig(readCheckedInConfig());
		const [first, ...rest] = config.topics;
		const invalid = {
			...config,
			topics: [{ ...first, queries: { ...first.queries, fr: "" } }, ...rest],
		};

		expect(() => parseResearchConfig(invalid)).toThrow(/missing the fr query/);
	});

	it("rejects duplicate topic ids", () => {
		const config = parseResearchConfig(readCheckedInConfig());
		const invalid = { ...config, topics: [...config.topics, config.topics[0]] };

		expect(() => parseResearchConfig(invalid)).toThrow(/duplicate topic id/);
	});

	it("rejects unsupported languages and malformed topics", () => {
		expect(() =>
			parseResearchConfig({
				version: 1,
				languages: ["de"],
				topics: [],
			}),
		).toThrow(/unsupported language/);

		expect(() =>
			parseResearchConfig({
				version: 1,
				languages: ["en"],
				topics: [{ id: "Copper", label: "x", assumptions: [], codePaths: [] }],
			}),
		).toThrow(/kebab-case/);
	});
});
