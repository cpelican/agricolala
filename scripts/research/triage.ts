import {
	isRecord,
	readNonEmptyString,
	type ResearchTopicFindings,
	type TriageFinding,
	type TriagePlan,
} from "./types";
import { findingFingerprint } from "./fingerprint";
import { buildTopicPrompt, type ChatMessage } from "./triage-prompt";
import {
	extractJsonObject,
	MAX_FINDINGS_PER_TOPIC,
	parseTriageResponse,
} from "./triage-response";

const DEFAULT_MODEL = "gemini-2.5-flash";
// Gemini's OpenAI-compatible endpoint: free tier, one GEMINI_API_KEY secret.
const DEFAULT_BASE_URL =
	"https://generativelanguage.googleapis.com/v1beta/openai";

export type TriageModelConfig = {
	apiKey: string;
	model: string;
	baseUrl: string;
	fetchImpl?: typeof fetch;
};

export type TriageRunOptions = {
	maxPerTopic?: number;
	now?: Date;
	log?: (message: string) => void;
};

export type TriageRunResult = {
	plan: TriagePlan;
	errors: string[];
};

/** Reads the free-model settings; returns null when no key is configured. */
export function modelConfigFromEnv(): TriageModelConfig | null {
	const apiKey =
		readNonEmptyString(process.env.GEMINI_API_KEY) ??
		readNonEmptyString(process.env.RESEARCH_MODEL_API_KEY);
	if (!apiKey) {
		return null;
	}
	return {
		apiKey,
		model: readNonEmptyString(process.env.RESEARCH_MODEL) ?? DEFAULT_MODEL,
		baseUrl:
			readNonEmptyString(process.env.RESEARCH_MODEL_BASE_URL) ??
			DEFAULT_BASE_URL,
	};
}

function snippet(text: string): string {
	const compact = text.replace(/\s+/g, " ").trim();
	return compact.length > 200 ? `${compact.slice(0, 200)}…` : compact;
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

/** Calls any OpenAI-compatible chat endpoint; Gemini's free tier is the default. */
export async function callTriageModel(
	messages: ChatMessage[],
	config: TriageModelConfig,
): Promise<string> {
	const url = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
	const fetchImpl = config.fetchImpl ?? fetch;
	let lastError: Error | null = null;

	for (let attempt = 1; attempt <= 3; attempt += 1) {
		try {
			const response = await fetchImpl(url, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${config.apiKey}`,
				},
				body: JSON.stringify({
					model: config.model,
					messages,
					temperature: 0.1,
				}),
				signal: AbortSignal.timeout(60_000),
			});
			if (!response.ok) {
				const body = await response.text();
				lastError = new Error(`Model ${response.status}: ${snippet(body)}`);
				if (response.status !== 429 && response.status < 500) {
					throw lastError;
				}
			} else {
				const payload: unknown = await response.json();
				const choices =
					isRecord(payload) && Array.isArray(payload.choices)
						? payload.choices
						: [];
				const first: unknown = choices[0];
				const message =
					isRecord(first) && isRecord(first.message) ? first.message : null;
				const content = message ? readNonEmptyString(message.content) : null;
				if (!content) {
					throw new Error("Model response has no message content");
				}
				return content;
			}
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error));
			if (attempt === 3) {
				throw lastError;
			}
		}
		await wait(1000 * attempt);
	}

	throw lastError ?? new Error("Model call failed");
}

/**
 * Runs one model call per topic, retries once on malformed JSON, and dedupes findings.
 * Topic failures are collected instead of aborting the whole monthly run.
 */
export async function runTriage(
	findings: ResearchTopicFindings[],
	config: TriageModelConfig,
	options: TriageRunOptions = {},
): Promise<TriageRunResult> {
	const log = options.log ?? console.info;
	const maxPerTopic = options.maxPerTopic ?? MAX_FINDINGS_PER_TOPIC;
	const collected: TriageFinding[] = [];
	const errors: string[] = [];
	const seen = new Set<string>();

	for (const [index, topic] of findings.entries()) {
		const paperCount = topic.queries.reduce(
			(total, query) => total + query.papers.length,
			0,
		);
		if (paperCount === 0) {
			log(
				`[${index + 1}/${findings.length}] ${topic.topicId}: no papers, skipped`,
			);
			continue;
		}

		log(
			`[${index + 1}/${findings.length}] ${topic.topicId}: ${paperCount} papers`,
		);
		let lastError: Error | null = null;
		for (let attempt = 1; attempt <= 2; attempt += 1) {
			try {
				const content = await callTriageModel(buildTopicPrompt(topic), config);
				const parsed = parseTriageResponse(
					extractJsonObject(content),
					topic,
					maxPerTopic,
				);
				for (const finding of parsed) {
					const fingerprint = findingFingerprint(finding);
					if (!seen.has(fingerprint)) {
						seen.add(fingerprint);
						collected.push(finding);
					}
				}
				lastError = null;
				break;
			} catch (error) {
				lastError = error instanceof Error ? error : new Error(String(error));
				log(`  attempt ${attempt} failed: ${snippet(lastError.message)}`);
			}
		}
		if (lastError) {
			errors.push(`${topic.topicId}: ${lastError.message}`);
		}
	}

	const confidenceRank: Record<TriageFinding["confidence"], number> = {
		high: 0,
		medium: 1,
		low: 2,
	};
	const sorted = [...collected].sort(
		(a, b) => confidenceRank[a.confidence] - confidenceRank[b.confidence],
	);

	return {
		plan: {
			generatedAt: (options.now ?? new Date()).toISOString(),
			model: config.model,
			findings: sorted,
		},
		errors,
	};
}
