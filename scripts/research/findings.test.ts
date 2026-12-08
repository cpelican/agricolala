import { describe, expect, it } from "vitest";
import { parseResearchFindings } from "./findings";
import { makeFindings } from "./test-helpers";

describe("parseResearchFindings", () => {
	it("round-trips the scan output", () => {
		const findings = makeFindings();
		const parsed = parseResearchFindings(JSON.parse(JSON.stringify(findings)));

		expect(parsed).toEqual(findings);
	});

	it("rejects an unsupported version", () => {
		expect(() =>
			parseResearchFindings({ ...makeFindings(), version: 2 }),
		).toThrow(/version/);
	});

	it("rejects an unsupported language", () => {
		expect(() =>
			parseResearchFindings({
				version: 1,
				generatedAt: "2026-12-08T06:00:00.000Z",
				since: "2026-08-10",
				languages: ["de"],
				topics: [],
			}),
		).toThrow(/unsupported language/);
	});

	it("rejects a query with an unknown language", () => {
		expect(() =>
			parseResearchFindings({
				version: 1,
				generatedAt: "2026-12-08T06:00:00.000Z",
				since: "2026-08-10",
				languages: ["en"],
				topics: [
					{
						topicId: "copper",
						label: "Copper",
						assumptions: ["a"],
						codePaths: ["lib/x.ts"],
						queries: [
							{
								language: "de",
								query: "x",
								total: 0,
								costUsd: 0,
								papers: [],
							},
						],
					},
				],
			}),
		).toThrow(/unsupported query language/);
	});

	it("rejects an invalid paper", () => {
		expect(() =>
			parseResearchFindings({
				version: 1,
				generatedAt: "2026-12-08T06:00:00.000Z",
				since: "2026-08-10",
				languages: ["en"],
				topics: [
					{
						topicId: "copper",
						label: "Copper",
						assumptions: ["a"],
						codePaths: ["lib/x.ts"],
						queries: [
							{
								language: "en",
								query: "x",
								total: 1,
								costUsd: 0,
								papers: [{ id: "", display_name: "" }],
							},
						],
					},
				],
			}),
		).toThrow(/invalid paper/);
	});
});
