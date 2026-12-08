import { writeFileSync } from "node:fs";
import { digestFingerprint, fingerprintMarker } from "./fingerprint";
import { paperKey, renderPaperCitation } from "./papers";
import type {
	ResearchFindings,
	ResearchPaper,
	TriageFinding,
	TriageKind,
} from "./types";
import { commentSafeJson, escapeMarkdown } from "./untrusted-text";

export type IssueMeta = {
	model: string;
	generatedAt: string;
	runUrl?: string;
};

export type PublishableFinding = {
	finding: TriageFinding;
	papers: ResearchPaper[];
	fingerprint: string;
};

function confidenceLabel(confidence: TriageFinding["confidence"]): string {
	return confidence.charAt(0).toUpperCase() + confidence.slice(1);
}

function kindLabel(kind: TriageKind): string {
	return kind === "feature" ? "feature idea" : kind;
}

/** Issue body: the app assumption, the paper evidence and a concrete next step. */
export function renderIssueBody(
	item: PublishableFinding,
	meta: IssueMeta,
): string {
	const { finding, papers, fingerprint } = item;
	const kind = finding.kind === "feature" ? "feature idea" : finding.kind;
	const paperKeys = papers.map(paperKey);
	const runLine = meta.runUrl ? ` [Workflow run](${meta.runUrl}).` : "";

	return [
		`## ${kindLabel(finding.kind)}: ${escapeMarkdown(finding.title)}`,
		"",
		`**Confidence:** ${confidenceLabel(finding.confidence)} · **Kind:** ${kind} · **Topic:** \`${finding.topicId}\``,
		"",
		"## What the paper says",
		"",
		escapeMarkdown(finding.summary),
		"",
		`> ${escapeMarkdown(finding.evidence)}`,
		"",
		"## Why it matters for Agricolala",
		"",
		"Assumption(s) this touches:",
		...finding.affectedAssumptions.map((assumption) => `- ${assumption}`),
		"",
		`Relevant code: ${finding.codePaths.map((path) => `\`${path}\``).join(", ")}`,
		"",
		"## Suggested next step",
		"",
		escapeMarkdown(finding.suggestedAction),
		"",
		"## Sources",
		"",
		...papers.map(renderPaperCitation),
		"",
		"---",
		`<sub>Opened by the monthly agricultural research scan with \`${meta.model}\` on ${meta.generatedAt.slice(0, 10)}.${runLine} Review the paper before changing agronomic logic.</sub>`,
		"",
		fingerprintMarker(fingerprint),
		`<!-- research-papers: ${commentSafeJson(paperKeys)} -->`,
		"",
	].join("\n");
}

/** Compact per-language digest for runs without a model key (or when the model fails). */
export function renderDigestBody(
	findings: ResearchFindings,
	meta: IssueMeta,
	note: string,
): string {
	const sections: string[] = [
		"## Monthly research digest",
		"",
		note,
		"",
		`Generated ${meta.generatedAt.slice(0, 10)} · papers since ${findings.since} · languages: ${findings.languages.join(", ")}`,
		"",
	];

	for (const topic of findings.topics) {
		const paperCount = topic.queries.reduce(
			(total, query) => total + query.papers.length,
			0,
		);
		sections.push(
			`<details><summary><b>${topic.label}</b> — ${paperCount} papers</summary>`,
			"",
			"Assumptions to check:",
			...topic.assumptions.map((assumption) => `- ${assumption}`),
			"",
			`Code: ${topic.codePaths.map((path) => `\`${path}\``).join(", ")}`,
			"",
		);
		for (const query of topic.queries) {
			sections.push(
				`**${query.language}** — ${query.total} results for “${query.query}”`,
				"",
			);
			if (query.papers.length === 0) {
				sections.push("_No papers in this window._", "");
				continue;
			}
			sections.push(...query.papers.map(renderPaperCitation), "");
		}
		sections.push("</details>", "");
	}

	sections.push(
		"---",
		`<sub>No model triage was applied. Run \`npm run research:triage\` locally, or add the free \`GEMINI_API_KEY\` secret to open issues automatically.${meta.runUrl ? ` [Workflow run](${meta.runUrl}).` : ""}</sub>`,
		"",
		fingerprintMarker(digestFingerprint(findings.generatedAt)),
	);
	return sections.join("\n");
}

export function digestIssueTitle(generatedAt: string): string {
	const month = generatedAt.slice(0, 7);
	return `[research] Monthly research digest — ${month}`;
}

export function appendStepSummary(markdown: string): void {
	const path = process.env.GITHUB_STEP_SUMMARY;
	if (!path) {
		return;
	}
	writeFileSync(path, `${markdown}\n`, { flag: "a" });
}

/** Human-readable run summary, also used as the GitHub Actions step summary. */
export function renderRunSummary(input: {
	created: Array<{ title: string; url: string }>;
	digestUrl?: string;
	skipped: number;
	errors: string[];
	model: string;
}): string {
	const lines = ["## Monthly research scan", ""];
	if (input.digestUrl) {
		lines.push(`- Digest: ${input.digestUrl}`);
	}
	for (const issue of input.created) {
		if (issue.url.startsWith("http")) {
			lines.push(`- Issue: [${escapeMarkdown(issue.title)}](${issue.url})`);
		} else {
			lines.push(`- Issue (dry run): ${escapeMarkdown(issue.title)}`);
		}
	}
	lines.push(`- Skipped (duplicate/low confidence/over cap): ${input.skipped}`);
	lines.push(`- Model: \`${input.model}\``);
	if (input.errors.length > 0) {
		lines.push("", "### Topic errors", "");
		for (const error of input.errors) {
			lines.push(`- ${escapeMarkdown(error)}`);
		}
	}
	return lines.join("\n");
}
