import type {
	ResearchFindings,
	ResearchPaper,
	ResearchTopicFindings,
	TriageFinding,
} from "./types";

export function makePaper(
	overrides: Partial<ResearchPaper> = {},
): ResearchPaper {
	return {
		id: "https://openalex.org/W111",
		doi: "10.1000/example",
		title: "Copper dose and downy mildew on grapevines",
		url: "https://doi.org/10.1000/example",
		publishedOn: "2026-01-15",
		year: 2026,
		language: "en",
		type: "article",
		citedByCount: 3,
		authors: ["A. Researcher"],
		venue: "Vitis",
		abstract: "A field trial found a lower copper dose was still effective.",
		...overrides,
	};
}

export function makeTopic(
	overrides: Partial<ResearchTopicFindings> = {},
): ResearchTopicFindings {
	return {
		topicId: "copper",
		label: "Copper",
		assumptions: ["Copper's annual limit is 4 kg/ha/year."],
		codePaths: ["lib/copper-budget-pacing.ts"],
		queries: [
			{
				language: "en",
				query: "copper vineyard downy mildew",
				total: 1,
				costUsd: 0.001,
				papers: [makePaper()],
			},
		],
		...overrides,
	};
}

export function makeFindings(
	topic: ResearchTopicFindings = makeTopic(),
): ResearchFindings {
	return {
		version: 1,
		generatedAt: "2026-12-08T06:00:00.000Z",
		since: "2026-08-10",
		languages: ["en"],
		topics: [topic],
	};
}

export function makeFinding(
	overrides: Partial<TriageFinding> = {},
): TriageFinding {
	return {
		topicId: "copper",
		kind: "contradiction",
		confidence: "high",
		title: "Lower copper doses may be enough",
		summary: "A trial found a lower dose controlled downy mildew.",
		evidence: "The reduced dose had the same efficacy as 100 g/ha.",
		affectedAssumptions: ["Copper's annual limit is 4 kg/ha/year."],
		codePaths: ["lib/copper-budget-pacing.ts"],
		suggestedAction: "Review the coverage anchor for copper.",
		paperIds: ["W111"],
		...overrides,
	};
}
