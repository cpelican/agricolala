import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extractFingerprints, findingFingerprint } from "./fingerprint";
import { paperKey, papersForFinding } from "./papers";
import {
	renderIssueBody,
	type IssueMeta,
	type PublishableFinding,
} from "./issue-render";
import {
	isRecord,
	readFiniteNumber,
	readNonEmptyString,
	type ResearchTopicFindings,
	type TriageFinding,
	type TriageKind,
} from "./types";

export const RESEARCH_LABEL = "research";
export const DIGEST_LABEL = "research-needs-triage";

const KIND_LABELS: Record<TriageKind, string> = {
	contradiction: "research-contradiction",
	feature: "research-feature",
	regulatory: "research-regulatory",
};

const LABELS = [
	{
		name: RESEARCH_LABEL,
		color: "0E8A16",
		description: "Opened by the monthly vineyard research scan",
	},
	{
		name: KIND_LABELS.contradiction,
		color: "B60205",
		description: "Research contradicts an assumption encoded in the app",
	},
	{
		name: KIND_LABELS.feature,
		color: "1D76DB",
		description: "Research points to a missing capability or feature",
	},
	{
		name: KIND_LABELS.regulatory,
		color: "FBCA04",
		description: "Regulatory or residue finding that affects the app",
	},
	{
		name: DIGEST_LABEL,
		color: "D4C5F9",
		description: "Papers waiting for a manual research triage",
	},
];

export type GhOptions = {
	repo?: string;
	ghPath?: string;
	env?: NodeJS.ProcessEnv;
};

export type TrackedIssue = {
	number: number;
	title: string;
	body: string;
	url: string;
	state: string;
};

export type IssueDraft = {
	title: string;
	body: string;
	labels: string[];
};

function fail(message: string): never {
	throw new Error(message);
}

/** Runs a gh command with the workflow token (GH_TOKEN is read by gh). */
function runGh(args: string[], options: GhOptions): Promise<string> {
	return new Promise((resolve, reject) => {
		execFile(
			options.ghPath ?? "gh",
			args,
			{
				env: options.env ?? process.env,
				maxBuffer: 10 * 1024 * 1024,
			},
			(error, stdout, stderr) => {
				if (error) {
					reject(
						new Error(
							`gh ${args.slice(0, 2).join(" ")} failed: ${stderr.trim() || error.message}`,
						),
					);
					return;
				}
				resolve(stdout);
			},
		);
	});
}

function repoArgs(options: GhOptions): string[] {
	return options.repo ? ["--repo", options.repo] : [];
}

/** Idempotently creates/updates the labels used by the research issues. */
export async function ensureResearchLabels(options: GhOptions): Promise<void> {
	for (const label of LABELS) {
		await runGh(
			[
				"label",
				"create",
				label.name,
				"--color",
				label.color,
				"--description",
				label.description,
				"--force",
				...repoArgs(options),
			],
			options,
		);
	}
}

function readTrackedIssue(value: unknown): TrackedIssue | null {
	if (!isRecord(value)) {
		return null;
	}
	const number = readFiniteNumber(value.number);
	const title = readNonEmptyString(value.title);
	const body = typeof value.body === "string" ? value.body : null;
	const url = readNonEmptyString(value.url);
	const state = readNonEmptyString(value.state);
	if (number === null || !title || body === null || !url || !state) {
		return null;
	}
	return { number: Math.trunc(number), title, body, url, state };
}

/** All research issues (open and closed): closed ones are kept as history. */
export async function listTrackedIssues(
	options: GhOptions,
): Promise<TrackedIssue[]> {
	const stdout = await runGh(
		[
			"issue",
			"list",
			"--state",
			"all",
			"--label",
			RESEARCH_LABEL,
			"--limit",
			"500",
			"--json",
			"number,title,body,url,state",
			...repoArgs(options),
		],
		options,
	);
	const parsed: unknown = JSON.parse(stdout || "[]");
	if (!Array.isArray(parsed)) {
		return [];
	}
	const issues: TrackedIssue[] = [];
	for (const rawIssue of parsed) {
		const issue = readTrackedIssue(rawIssue);
		if (issue) {
			issues.push(issue);
		}
	}
	return issues;
}

export function existingFingerprints(issues: TrackedIssue[]): Set<string> {
	const fingerprints = new Set<string>();
	for (const issue of issues) {
		for (const fingerprint of extractFingerprints(issue.body)) {
			fingerprints.add(fingerprint);
		}
	}
	return fingerprints;
}

/** Paper keys already cited by an issue, read from the hidden marker. */
export function extractPaperKeys(body: string): string[] {
	// Ours is always the last marker; anything earlier came from the issue text.
	const match = Array.from(
		body.matchAll(/<!-- research-papers: (\[.*?\]) -->/g),
	).at(-1);
	if (!match) {
		return [];
	}
	try {
		const parsed: unknown = JSON.parse(match[1]);
		if (!Array.isArray(parsed)) {
			return [];
		}
		return parsed.filter((item): item is string => typeof item === "string");
	} catch {
		return [];
	}
}

export function existingPaperKeys(issues: TrackedIssue[]): Set<string> {
	const keys = new Set<string>();
	for (const issue of issues) {
		for (const key of extractPaperKeys(issue.body)) {
			keys.add(key);
		}
	}
	return keys;
}

/**
 * Drops low-confidence findings, findings already opened (fingerprint) and findings whose
 * evidence is entirely cited by an existing issue, then caps the run.
 */
export function selectNewFindings(
	findings: TriageFinding[],
	topics: ResearchTopicFindings[],
	issues: TrackedIssue[],
	maxIssues: number,
): { selected: PublishableFinding[]; skipped: number } {
	const fingerprints = existingFingerprints(issues);
	const paperKeys = existingPaperKeys(issues);
	const selected: PublishableFinding[] = [];
	let skipped = 0;

	for (const finding of findings) {
		if (selected.length >= maxIssues) {
			break;
		}
		const papers = papersForFinding(finding, topics);
		if (finding.confidence === "low" || papers.length === 0) {
			skipped += 1;
			continue;
		}
		const fingerprint = findingFingerprint(finding);
		const keys = papers.map(paperKey);
		const alreadyCited = keys.every((key) => paperKeys.has(key));
		if (fingerprints.has(fingerprint) || alreadyCited) {
			skipped += 1;
			continue;
		}
		selected.push({ finding, papers, fingerprint });
	}
	return { selected, skipped };
}

export function buildIssueDraft(
	item: PublishableFinding,
	meta: IssueMeta,
): IssueDraft {
	return {
		title: `[research] ${item.finding.title}`,
		body: renderIssueBody(item, meta),
		labels: [RESEARCH_LABEL, KIND_LABELS[item.finding.kind]],
	};
}

/** Creates one issue from a temp body file (avoids shell quoting of paper titles). */
export async function createIssue(
	draft: IssueDraft,
	options: GhOptions,
): Promise<string> {
	const directory = mkdtempSync(join(tmpdir(), "agricolala-research-"));
	const bodyPath = join(directory, "body.md");
	try {
		writeFileSync(bodyPath, draft.body, "utf8");
		const args = [
			"issue",
			"create",
			"--title",
			draft.title,
			"--body-file",
			bodyPath,
			...repoArgs(options),
		];
		for (const label of new Set(draft.labels)) {
			args.push("--label", label);
		}
		const stdout = await runGh(args, options);
		const url = stdout.trim().split("\n").pop();
		if (!url) {
			fail("gh issue create did not return an issue URL");
		}
		return url;
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
}
