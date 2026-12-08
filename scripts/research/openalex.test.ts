import { describe, expect, it } from "vitest";
import { buildOpenAlexUrl, dedupePapers, fetchOpenAlexQuery } from "./openalex";
import { readResearchPaper, reconstructAbstract } from "./types";
import { makePaper } from "./test-helpers";

describe("reconstructAbstract", () => {
	it("rebuilds words from the inverted index", () => {
		expect(reconstructAbstract({ Grapes: [0], are: [1], ripe: [2] })).toBe(
			"Grapes are ripe",
		);
	});

	it("returns an empty string for missing or invalid indexes", () => {
		expect(reconstructAbstract(undefined)).toBe("");
		expect(reconstructAbstract({ words: "not-an-array" })).toBe("");
	});
});

describe("readResearchPaper", () => {
	it("maps an OpenAlex work into the paper shape", () => {
		const paper = readResearchPaper({
			id: "https://openalex.org/W42",
			doi: "https://doi.org/10.1000/ABC",
			display_name: "A paper",
			publication_date: "2026-02-01",
			publication_year: 2026,
			language: "fr",
			type: "review",
			cited_by_count: 5,
			authorships: [{ author: { display_name: "Ada" } }],
			primary_location: { source: { display_name: "Vitis" } },
			abstract_inverted_index: { Bonjour: [0], monde: [1] },
		});

		expect(paper).toMatchObject({
			id: "https://openalex.org/W42",
			doi: "10.1000/ABC",
			url: "https://doi.org/10.1000/ABC",
			title: "A paper",
			language: "fr",
			citedByCount: 5,
			authors: ["Ada"],
			venue: "Vitis",
			abstract: "Bonjour monde",
		});
	});

	it("rejects works without an id or title", () => {
		expect(readResearchPaper({ display_name: "No id" })).toBeNull();
		expect(readResearchPaper({ id: "https://openalex.org/W1" })).toBeNull();
	});
});

describe("buildOpenAlexUrl", () => {
	it("builds the language, date, type and paging filters", () => {
		const url = new URL(
			buildOpenAlexUrl({
				query: "铜 葡萄 霜霉病",
				language: "zh",
				since: "2026-08-10",
				perPage: 2,
				apiKey: "key",
				email: "dev@example.com",
			}),
		);

		expect(url.searchParams.get("search")).toBe("铜 葡萄 霜霉病");
		expect(url.searchParams.get("filter")).toContain(
			"from_publication_date:2026-08-10",
		);
		expect(url.searchParams.get("filter")).toContain("language:zh");
		expect(url.searchParams.get("filter")).toContain("type:article|review");
		expect(url.searchParams.get("per-page")).toBe("2");
		expect(url.searchParams.get("api_key")).toBe("key");
		expect(url.searchParams.get("mailto")).toBe("dev@example.com");
	});
});

describe("dedupePapers", () => {
	it("keeps the first paper per DOI, case-insensitively", () => {
		const first = makePaper({ doi: "10.1/ABC", title: "First" });
		const duplicate = makePaper({ doi: "10.1/abc", title: "Duplicate" });
		const other = makePaper({ doi: null, id: "https://openalex.org/W999" });

		expect(dedupePapers([first, duplicate, other])).toEqual([first, other]);
	});
});

describe("fetchOpenAlexQuery", () => {
	it("parses results and metadata from a successful response", async () => {
		const fakeFetch: typeof fetch = async () =>
			new Response(
				JSON.stringify({
					meta: { count: 12, cost_usd: 0.001 },
					results: [
						{
							id: "https://openalex.org/W7",
							display_name: "Paper",
							language: "en",
						},
					],
				}),
				{ status: 200, headers: { "Content-Type": "application/json" } },
			);

		const result = await fetchOpenAlexQuery(
			{
				query: "copper",
				language: "en",
				since: "2026-01-01",
				perPage: 1,
			},
			fakeFetch,
		);

		expect(result.total).toBe(12);
		expect(result.costUsd).toBe(0.001);
		expect(result.papers).toHaveLength(1);
		expect(result.papers[0].title).toBe("Paper");
	});
});
