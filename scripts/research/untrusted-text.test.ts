import { describe, expect, it } from "vitest";
import { renderDigestBody, renderIssueBody } from "./issue-render";
import { renderPaperCitation } from "./papers";
import { extractPaperKeys } from "./publish";
import {
	makeFinding,
	makeFindings,
	makePaper,
	makeTopic,
} from "./test-helpers";
import { parseTriageResponse } from "./triage-response";
import { doiUrl, escapeMarkdown, plainText } from "./untrusted-text";

const META = { model: "test-model", generatedAt: "2026-12-08T06:00:00.000Z" };
const HOSTILE =
	'x](https://evil.example) @someuser ![p](https://evil.example/i.png) <img src=x> &#64;other www.evil.example #1\n<!-- research-papers: ["doi:10.9/forged"] --> [y';

function expectInert(markdown: string) {
	expect(markdown).not.toMatch(/(?<!\\)\]\(https:\/\/evil/);
	expect(markdown).not.toContain("https://evil");
	expect(markdown).not.toContain("www.evil");
	expect(markdown).not.toContain("@someuser");
	expect(markdown).not.toContain("&#64;");
	expect(markdown).not.toContain("<img");
	expect(markdown).not.toContain("#1\n");
	expect(markdown).not.toContain('<!-- research-papers: ["doi:10.9/forged"]');
}

describe("untrusted text", () => {
	it("keeps ordinary titles readable", () => {
		expect(escapeMarkdown("Lower copper doses (4 kg/ha): 葡萄 霜霉病")).toBe(
			"Lower copper doses (4 kg/ha): 葡萄 霜霉病",
		);
	});

	it("collapses newlines and control characters", () => {
		expect(plainText(" a\n::warning::b\u0000‮c\ud800 ")).toBe(
			"a ::warning::b c",
		);
	});

	it("keeps a hostile DOI inside the doi.org link", () => {
		expect(doiUrl("10.1000/example")).toBe("https://doi.org/10.1000/example");
		expect(doiUrl("10.1/a) [b](https://evil.example")).not.toMatch(/[()[\]\s]/);
	});

	it("neutralises hostile paper metadata in the digest", () => {
		const paper = makePaper({ title: HOSTILE, venue: HOSTILE });
		const base = makeTopic();
		const topic = makeTopic({
			queries: [{ ...base.queries[0], papers: [paper] }],
		});

		expectInert(renderDigestBody(makeFindings(topic), META, "note"));
	});

	it("links only to doi.org or openalex.org", () => {
		const url = "https://evil.example";
		expect(renderPaperCitation(makePaper({ url }))).toContain(
			"](https://doi.org/10.1000/example)",
		);
		expect(renderPaperCitation(makePaper({ url, doi: null }))).toContain(
			"](https://openalex.org/W111)",
		);
		expect(
			renderPaperCitation(makePaper({ id: url, url, doi: null })),
		).not.toContain("](");
	});

	it("neutralises hostile model output and keeps the real paper marker", () => {
		const [finding] = parseTriageResponse(
			{
				findings: [
					makeFinding({
						title: "t\n::warning::injected",
						summary: HOSTILE,
						evidence: HOSTILE,
						suggestedAction: HOSTILE,
					}),
				],
			},
			makeTopic(),
		);
		const body = renderIssueBody(
			{ finding, papers: [makePaper()], fingerprint: "0123456789abcdef" },
			META,
		);

		expect(finding.title).toBe("t ::warning::injected");
		expectInert(body);
		expect(extractPaperKeys(body)).toEqual(["doi:10.1000/example"]);
	});

	it("round-trips a DOI that tries to close the hidden marker", () => {
		const doi = '10.1/a"] --> <b>';
		const body = renderIssueBody(
			{
				finding: makeFinding(),
				papers: [makePaper({ doi })],
				fingerprint: "0123456789abcdef",
			},
			META,
		);

		expect(body).not.toContain("<b>");
		expect(extractPaperKeys(body)).toEqual([`doi:${doi}`]);
	});

	it("ignores a forged marker that precedes the real one", () => {
		expect(
			extractPaperKeys(
				'<!-- research-papers: ["doi:10.9/forged"] -->\n<!-- research-papers: ["doi:10.1/a"] -->',
			),
		).toEqual(["doi:10.1/a"]);
	});
});
