import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { parseResearchConfig } from "./config";
import { fetchOpenAlexQuery } from "./openalex";
import {
	isResearchLanguage,
	type ResearchConfig,
	type ResearchFindings,
	type ResearchLanguage,
	type ResearchTopic,
	type ResearchTopicFindings,
} from "./types";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export type ScanOptions = {
	configPath: string;
	outPath: string;
	sinceDays: number;
	perPage: number;
	languages?: ResearchLanguage[];
	topicIds?: string[];
	apiKey?: string;
	email?: string;
	fetchImpl?: typeof fetch;
	now?: Date;
};

function fail(message: string): never {
	throw new Error(message);
}

function readInteger(value: string, name: string, min: number, max: number) {
	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
		fail(`--${name} must be an integer between ${min} and ${max}`);
	}
	return parsed;
}

function readList(value: string | undefined): string[] | undefined {
	if (value === undefined) {
		return undefined;
	}
	const items = value
		.split(",")
		.map((item) => item.trim())
		.filter((item) => item !== "");
	return items.length === 0 ? undefined : items;
}

/** `[--config <path>] [--out <path>] [--since-days <n>] [--per-page <n>] [--languages en,fr] [--topics id]` */
export function parseScanArgs(argv: string[]): ScanOptions {
	const { values } = parseArgs({
		args: argv,
		options: {
			config: { type: "string", default: "scripts/research-config.json" },
			out: { type: "string", default: "research/findings.json" },
			"since-days": { type: "string", default: "120" },
			"per-page": { type: "string", default: "2" },
			languages: { type: "string" },
			topics: { type: "string" },
		},
		strict: true,
	});

	const rawLanguages = readList(values.languages);
	const languages: ResearchLanguage[] = [];
	for (const rawLanguage of rawLanguages ?? []) {
		if (!isResearchLanguage(rawLanguage)) {
			fail(`unsupported language "${rawLanguage}" (use en, zh, fr, it, es)`);
		}
		languages.push(rawLanguage);
	}

	return {
		configPath: values.config,
		outPath: values.out,
		sinceDays: readInteger(values["since-days"], "since-days", 1, 3650),
		perPage: readInteger(values["per-page"], "per-page", 1, 10),
		languages: languages.length > 0 ? languages : undefined,
		topicIds: readList(values.topics),
	};
}

function selectTopics(
	config: ResearchConfig,
	topicIds: string[] | undefined,
): ResearchTopic[] {
	if (!topicIds) {
		return config.topics;
	}
	const selected: ResearchTopic[] = [];
	for (const topicId of topicIds) {
		const topic = config.topics.find((candidate) => candidate.id === topicId);
		if (!topic) {
			fail(`unknown topic "${topicId}"`);
		}
		selected.push(topic);
	}
	return selected;
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

async function scanTopic(
	topic: ResearchTopic,
	languages: ResearchLanguage[],
	options: ScanOptions,
	since: string,
): Promise<ResearchTopicFindings> {
	const queries = [];
	for (const language of languages) {
		queries.push(
			await fetchOpenAlexQuery(
				{
					query: topic.queries[language],
					language,
					since,
					perPage: options.perPage,
					apiKey: options.apiKey,
					email: options.email,
				},
				options.fetchImpl,
			),
		);
		await wait(200);
	}
	return {
		topicId: topic.id,
		label: topic.label,
		assumptions: topic.assumptions,
		codePaths: topic.codePaths,
		queries,
	};
}

/**
 * Reads the checked-in config and queries OpenAlex once per topic/language. Writes the
 * findings file and returns it, so the triage step is a pure read of that file.
 */
export async function runScan(options: ScanOptions): Promise<ResearchFindings> {
	const config = parseResearchConfig(
		JSON.parse(readFileSync(options.configPath, "utf8")) as unknown,
	);
	const languages = options.languages ?? config.languages;
	const topics = selectTopics(config, options.topicIds);
	const now = options.now ?? new Date();
	const since = new Date(now.getTime() - options.sinceDays * MS_PER_DAY)
		.toISOString()
		.slice(0, 10);
	const requestCount = topics.length * languages.length;

	if (!options.apiKey) {
		console.warn(
			"⚠️  OPENALEX_API_KEY is not set: using the shared anonymous budget (~$0.10/day, shared per IP).",
		);
	}
	console.info(
		`🔎 Scanning ${topics.length} topics × ${languages.length} languages (${requestCount} requests since ${since})`,
	);

	const topicFindings: ResearchTopicFindings[] = [];
	for (const [index, topic] of topics.entries()) {
		console.info(`[${index + 1}/${topics.length}] ${topic.id}`);
		topicFindings.push(await scanTopic(topic, languages, options, since));
	}

	const findings: ResearchFindings = {
		version: 1,
		generatedAt: now.toISOString(),
		since,
		languages,
		topics: topicFindings,
	};

	mkdirSync(dirname(options.outPath), { recursive: true });
	writeFileSync(
		options.outPath,
		`${JSON.stringify(findings, null, "\t")}\n`,
		"utf8",
	);

	const paperCount = topicFindings.reduce(
		(total, topic) =>
			total +
			topic.queries.reduce(
				(queryTotal, query) => queryTotal + query.papers.length,
				0,
			),
		0,
	);
	const cost = topicFindings.reduce(
		(total, topic) =>
			total +
			topic.queries.reduce(
				(queryTotal, query) => queryTotal + (query.costUsd ?? 0),
				0,
			),
		0,
	);
	console.info(
		`✅ ${paperCount} papers written to ${options.outPath} (estimated cost $${cost.toFixed(3)})`,
	);
	return findings;
}
