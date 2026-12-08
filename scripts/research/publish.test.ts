import { describe, expect, it } from "vitest";
import {
	digestFingerprint,
	extractFingerprints,
	findingFingerprint,
	fingerprintMarker,
} from "./fingerprint";
import {
	digestIssueTitle,
	renderDigestBody,
	renderIssueBody,
} from "./issue-render";
import {
	extractPaperKeys,
	selectNewFindings,
	type TrackedIssue,
} from "./publish";
import {
	makeFinding,
	makeFindings,
	makePaper,
	makeTopic,
} from "./test-helpers";

function makeIssue(body: string, number = 1): TrackedIssue {
	return {
		number,
		title: "[research] Existing",
		body,
		url: `https://github.com/cpelican/agricolala/issues/${number}`,
		state: "OPEN",
	};
}

const META = {
	model: "test-model",
	generatedAt: "2026-12-08T06:00:00.000Z",
	runUrl: "https://github.com/cpelican/agricolala/actions/runs/1",
};

describe("fingerprints", () => {
	it("ignores case, punctuation and spacing but keeps topic and kind", () => {
		const base = makeFinding();
		const same = makeFinding({ title: "LOWER   copper doses may be enough!" });

		expect(findingFingerprint(base)).toHaveLength(16);
		expect(findingFingerprint(base)).toBe(findingFingerprint(same));
		expect(findingFingerprint({ ...base, kind: "feature" })).not.toBe(
			findingFingerprint(base),
		);
		expect(findingFingerprint({ ...base, topicId: "sulfur" })).not.toBe(
			findingFingerprint(base),
		);
	});

	it("extracts markers from issue bodies", () => {
		const fingerprint = findingFingerprint(makeFinding());
		expect(extractFingerprints(`${fingerprintMarker(fingerprint)}\n`)).toEqual([
			fingerprint,
		]);
		expect(extractFingerprints("no marker")).toEqual([]);
	});

	it("keys the digest by month", () => {
		expect(digestFingerprint("2026-12-08T06:00:00.000Z")).toBe(
			digestFingerprint("2026-12-28T06:00:00.000Z"),
		);
		expect(digestFingerprint("2026-12-08T06:00:00.000Z")).not.toBe(
			digestFingerprint("2027-01-08T06:00:00.000Z"),
		);
	});
});

describe("selectNewFindings", () => {
	const finding = makeFinding();
	const topics = [makeTopic()];

	it("selects fresh, high-confidence findings", () => {
		const result = selectNewFindings([finding], topics, [], 5);

		expect(result.selected).toHaveLength(1);
		expect(result.skipped).toBe(0);
		expect(result.selected[0].papers[0].doi).toBe("10.1000/example");
	});

	it("skips findings already opened", () => {
		const result = selectNewFindings(
			[finding],
			topics,
			[makeIssue(fingerprintMarker(findingFingerprint(finding)))],
			5,
		);

		expect(result.selected).toHaveLength(0);
		expect(result.skipped).toBe(1);
	});

	it("skips findings whose evidence is already cited", () => {
		const result = selectNewFindings(
			[finding],
			topics,
			[makeIssue('<!-- research-papers: ["doi:10.1000/example"] -->')],
			5,
		);

		expect(result.selected).toHaveLength(0);
		expect(result.skipped).toBe(1);
	});

	it("skips low-confidence findings", () => {
		const result = selectNewFindings(
			[makeFinding({ confidence: "low" })],
			topics,
			[],
			5,
		);

		expect(result.selected).toHaveLength(0);
		expect(result.skipped).toBe(1);
	});

	it("caps the number of issues per run", () => {
		const result = selectNewFindings(
			[finding, makeFinding({ title: "Another finding" })],
			topics,
			[],
			1,
		);

		expect(result.selected).toHaveLength(1);
	});
});

describe("renderIssueBody", () => {
	it("includes the evidence, assumption, DOI and dedupe markers", () => {
		const finding = makeFinding();
		const item = {
			finding,
			papers: [makePaper()],
			fingerprint: findingFingerprint(finding),
		};

		const body = renderIssueBody(item, META);

		expect(body).toContain("contradiction: Lower copper doses may be enough");
		expect(body).toContain("Copper's annual limit is 4 kg/ha/year.");
		expect(body).toContain("https://doi.org/10.1000/example");
		expect(body).toContain("`lib/copper-budget-pacing.ts`");
		expect(body).toContain(fingerprintMarker(item.fingerprint));
		expect(body).toContain('<!-- research-papers: ["doi:10.1000/example"] -->');
		expect(body).toContain("actions/runs/1");
	});
});

describe("renderDigestBody", () => {
	it("lists the papers and carries a monthly digest marker", () => {
		const findings = makeFindings();
		const body = renderDigestBody(findings, META, "No model key.");

		expect(body).toContain("Monthly research digest");
		expect(body).toContain("Copper's annual limit");
		expect(body).toContain("https://doi.org/10.1000/example");
		expect(body).toContain("No model key.");
		expect(body).toContain(
			fingerprintMarker(digestFingerprint(findings.generatedAt)),
		);
		expect(digestIssueTitle(findings.generatedAt)).toBe(
			"[research] Monthly research digest — 2026-12",
		);
	});
});

describe("extractPaperKeys", () => {
	it("reads the paper marker and ignores malformed JSON", () => {
		expect(
			extractPaperKeys('<!-- research-papers: ["doi:10.1/a","id:W1"] -->'),
		).toEqual(["doi:10.1/a", "id:W1"]);
		expect(
			extractPaperKeys('<!-- research-papers: ["unterminated] -->'),
		).toEqual([]);
	});
});
