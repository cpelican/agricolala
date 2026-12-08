import { describe, expect, it } from "vitest";
import { runTriage } from "./triage";
import { extractJsonObject, parseTriageResponse } from "./triage-response";
import { makePaper, makeTopic } from "./test-helpers";

function modelResponse(content: unknown): Response {
	return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
		status: 200,
		headers: { "Content-Type": "application/json" },
	});
}

describe("extractJsonObject", () => {
	it("accepts plain JSON, fenced JSON and prose around JSON", () => {
		expect(extractJsonObject('{"findings":[]}')).toEqual({ findings: [] });
		expect(extractJsonObject('```json\n{"findings":[]}\n```')).toEqual({
			findings: [],
		});
		expect(
			extractJsonObject('Here is the result:\n{"findings":[]}\nDone.'),
		).toEqual({ findings: [] });
	});

	it("rejects text without a JSON object", () => {
		expect(() => extractJsonObject("no json here")).toThrow(/did not return/);
	});
});

describe("parseTriageResponse", () => {
	it("keeps valid findings and drops noise and hallucinated papers", () => {
		const topic = makeTopic({
			queries: [
				{
					language: "en",
					query: "copper",
					total: 1,
					costUsd: 0.001,
					papers: [makePaper({ id: "https://openalex.org/W111" })],
				},
			],
		});

		const findings = parseTriageResponse(
			{
				findings: [
					{
						kind: "contradiction",
						confidence: "high",
						title: "Lower copper dose works",
						summary: "A trial found a lower dose was effective.",
						evidence: "The lower dose matched the standard dose.",
						affectedAssumptions: topic.assumptions,
						codePaths: topic.codePaths,
						suggestedAction: "Check the copper anchor.",
						paperIds: ["W111"],
					},
					{
						kind: "noise",
						confidence: "high",
						title: "Not relevant",
						summary: "x",
						evidence: "x",
						affectedAssumptions: [],
						codePaths: [],
						suggestedAction: "x",
						paperIds: ["W111"],
					},
					{
						kind: "feature",
						confidence: "high",
						title: "Invented paper",
						summary: "x",
						evidence: "x",
						affectedAssumptions: topic.assumptions,
						codePaths: topic.codePaths,
						suggestedAction: "x",
						paperIds: ["W999"],
					},
				],
			},
			topic,
		);

		expect(findings).toHaveLength(1);
		expect(findings[0]).toMatchObject({
			kind: "contradiction",
			confidence: "high",
			paperIds: ["W111"],
			topicId: "copper",
		});
	});

	it("falls back to the configured assumptions when the model paraphrases", () => {
		const topic = makeTopic();
		const findings = parseTriageResponse(
			{
				findings: [
					{
						kind: "regulatory",
						confidence: "medium",
						title: "New limit",
						summary: "x",
						evidence: "x",
						affectedAssumptions: ["A paraphrase"],
						codePaths: ["not/a/real/path.ts"],
						suggestedAction: "x",
						paperIds: ["W111"],
					},
				],
			},
			topic,
		);

		expect(findings[0].affectedAssumptions).toEqual(topic.assumptions);
		expect(findings[0].codePaths).toEqual(topic.codePaths);
	});

	it("caps findings per topic", () => {
		const topic = makeTopic();
		const rawFinding = {
			kind: "feature",
			confidence: "high",
			title: "Feature",
			summary: "x",
			evidence: "x",
			affectedAssumptions: topic.assumptions,
			codePaths: topic.codePaths,
			suggestedAction: "x",
			paperIds: ["W111"],
		};

		const findings = parseTriageResponse(
			{ findings: [rawFinding, rawFinding, rawFinding, rawFinding] },
			topic,
			2,
		);

		expect(findings).toHaveLength(2);
	});
});

describe("runTriage", () => {
	it("collects findings, sorts by confidence and reports no errors", async () => {
		const topic = makeTopic();
		const payload = {
			findings: [
				{
					kind: "contradiction",
					confidence: "low",
					title: "A weak signal",
					summary: "x",
					evidence: "x",
					affectedAssumptions: topic.assumptions,
					codePaths: topic.codePaths,
					suggestedAction: "x",
					paperIds: ["W111"],
				},
				{
					kind: "feature",
					confidence: "high",
					title: "A clear gap",
					summary: "x",
					evidence: "x",
					affectedAssumptions: topic.assumptions,
					codePaths: topic.codePaths,
					suggestedAction: "x",
					paperIds: ["W111"],
				},
			],
		};

		const result = await runTriage(
			[topic],
			{
				apiKey: "test",
				model: "test-model",
				baseUrl: "https://model.test/v1",
				fetchImpl: async () => modelResponse(JSON.stringify(payload)),
			},
			{ log: () => {}, now: new Date("2026-12-08T06:00:00.000Z") },
		);

		expect(result.errors).toEqual([]);
		expect(result.plan.findings.map((finding) => finding.confidence)).toEqual([
			"high",
			"low",
		]);
		expect(result.plan.model).toBe("test-model");
	});

	it("records a topic error instead of throwing", async () => {
		const topic = makeTopic();
		const result = await runTriage(
			[topic],
			{
				apiKey: "test",
				model: "test-model",
				baseUrl: "https://model.test/v1",
				fetchImpl: async () => modelResponse("not json"),
			},
			{ log: () => {} },
		);

		expect(result.plan.findings).toEqual([]);
		expect(result.errors).toHaveLength(1);
	});
});
