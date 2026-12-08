// Triages research/findings.json into GitHub issues. Uses a free OpenAI-compatible model
// (Gemini by default) and falls back to a single digest issue when no key is configured
// or every topic fails.
//   npm run research:triage -- [--max-issues 5] [--dry-run] [--repo owner/name]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { parseResearchFindings } from "./research/findings";
import { digestFingerprint } from "./research/fingerprint";
import {
	appendStepSummary,
	digestIssueTitle,
	renderDigestBody,
	renderRunSummary,
	type IssueMeta,
} from "./research/issue-render";
import {
	buildIssueDraft,
	createIssue,
	DIGEST_LABEL,
	ensureResearchLabels,
	existingFingerprints,
	listTrackedIssues,
	RESEARCH_LABEL,
	selectNewFindings,
	type GhOptions,
} from "./research/publish";
import { modelConfigFromEnv, runTriage } from "./research/triage";
import { readNonEmptyString, type ResearchFindings } from "./research/types";

type CliOptions = {
	findingsPath: string;
	planPath: string;
	maxIssues: number;
	dryRun: boolean;
	repo?: string;
};

function parseCli(argv: string[]): CliOptions {
	const { values } = parseArgs({
		args: argv,
		options: {
			findings: { type: "string", default: "research/findings.json" },
			plan: { type: "string", default: "research/triage-plan.json" },
			"max-issues": { type: "string", default: "5" },
			"dry-run": { type: "boolean", default: false },
			repo: { type: "string" },
		},
		strict: true,
	});

	const maxIssues = Number(values["max-issues"]);
	if (!Number.isInteger(maxIssues) || maxIssues < 0 || maxIssues > 50) {
		throw new Error("--max-issues must be an integer between 0 and 50");
	}

	return {
		findingsPath: values.findings,
		planPath: values.plan,
		maxIssues,
		dryRun: values["dry-run"],
		repo: readNonEmptyString(values.repo) ?? undefined,
	};
}

function writeText(path: string, content: string): void {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content, "utf8");
}

function writeJson(path: string, value: unknown): void {
	writeText(path, `${JSON.stringify(value, null, "\t")}\n`);
}

function buildRunUrl(): string | undefined {
	const server = readNonEmptyString(process.env.GITHUB_SERVER_URL);
	const repo = readNonEmptyString(process.env.GITHUB_REPOSITORY);
	const runId = readNonEmptyString(process.env.GITHUB_RUN_ID);
	return server && repo && runId
		? `${server}/${repo}/actions/runs/${runId}`
		: undefined;
}

function finish(summary: string): void {
	console.info(summary);
	appendStepSummary(summary);
}

type DigestInput = {
	findings: ResearchFindings;
	meta: IssueMeta;
	note: string;
	gh: GhOptions;
	cli: CliOptions;
};

async function publishDigest(
	input: DigestInput,
): Promise<{ digestUrl?: string; skipped: number }> {
	const { findings, meta, note, gh, cli } = input;
	const title = digestIssueTitle(findings.generatedAt);
	const body = renderDigestBody(findings, meta, note);
	const paperCount = findings.topics.reduce(
		(total, topic) =>
			total +
			topic.queries.reduce(
				(queryTotal, query) => queryTotal + query.papers.length,
				0,
			),
		0,
	);
	if (paperCount === 0) {
		console.info("🔍 No papers found in this window; digest skipped");
		return { skipped: 0 };
	}

	if (cli.dryRun) {
		writeText("research/digest.md", body);
		console.info(`📝 Dry run: digest written to research/digest.md (${title})`);
		return { skipped: 0 };
	}

	await ensureResearchLabels(gh);
	const issues = await listTrackedIssues(gh);
	if (
		existingFingerprints(issues).has(digestFingerprint(findings.generatedAt))
	) {
		console.info("↩️  A digest already exists for this month, skipped");
		return { skipped: 1 };
	}

	const url = await createIssue(
		{ title, body, labels: [RESEARCH_LABEL, DIGEST_LABEL] },
		gh,
	);
	console.info(`✅ Digest: ${url}`);
	return { digestUrl: url, skipped: 0 };
}

async function main() {
	const cli = parseCli(process.argv.slice(2));
	const findings = parseResearchFindings(
		JSON.parse(readFileSync(cli.findingsPath, "utf8")) as unknown,
	);
	const gh: GhOptions = {
		repo:
			cli.repo ??
			readNonEmptyString(process.env.GITHUB_REPOSITORY) ??
			undefined,
	};
	const baseMeta: IssueMeta = {
		model: "digest",
		generatedAt: findings.generatedAt,
		runUrl: buildRunUrl(),
	};
	const model = modelConfigFromEnv();

	if (!model) {
		const result = await publishDigest({
			findings,
			meta: { ...baseMeta, model: "no model key" },
			note: "No model key is configured, so the papers below were not triaged. Add the free `GEMINI_API_KEY` repository secret to open issues automatically, or run `npm run research:triage` locally.",
			gh,
			cli,
		});
		finish(
			renderRunSummary({
				created: [],
				digestUrl: result.digestUrl,
				skipped: result.skipped,
				errors: [],
				model: "no model key",
			}),
		);
		return;
	}

	console.info(`🤖 Triaging with ${model.model} (${model.baseUrl})`);
	const { plan, errors } = await runTriage(findings.topics, model);
	writeJson(cli.planPath, plan);
	console.info(
		`🧠 ${plan.findings.length} candidate findings (${errors.length} topic errors)`,
	);
	for (const finding of plan.findings) {
		console.info(`- [${finding.kind}/${finding.confidence}] ${finding.title}`);
	}

	if (plan.findings.length === 0 && errors.length > 0) {
		const result = await publishDigest({
			findings,
			meta: { ...baseMeta, model: model.model },
			note: "The model could not triage every topic, so all papers are listed below for manual review.",
			gh,
			cli,
		});
		finish(
			renderRunSummary({
				created: [],
				digestUrl: result.digestUrl,
				skipped: result.skipped,
				errors,
				model: model.model,
			}),
		);
		return;
	}

	if (cli.dryRun) {
		finish(
			renderRunSummary({
				created: plan.findings
					.filter((finding) => finding.confidence !== "low")
					.map((finding) => ({
						title: `[research] ${finding.title}`,
						url: "(dry run)",
					})),
				skipped: 0,
				errors,
				model: model.model,
			}),
		);
		return;
	}

	await ensureResearchLabels(gh);
	const issues = await listTrackedIssues(gh);
	const { selected, skipped } = selectNewFindings(
		plan.findings,
		findings.topics,
		issues,
		cli.maxIssues,
	);

	const created: Array<{ title: string; url: string }> = [];
	for (const item of selected) {
		const draft = buildIssueDraft(item, { ...baseMeta, model: model.model });
		const url = await createIssue(draft, gh);
		created.push({ title: draft.title, url });
		console.info(`✅ ${draft.title}: ${url}`);
	}
	writeJson("research/created-issues.json", created);

	finish(
		renderRunSummary({
			created,
			skipped,
			errors,
			model: model.model,
		}),
	);
}

main().catch((error: unknown) => {
	console.error("❌ Research triage failed:", error);
	process.exitCode = 1;
});
