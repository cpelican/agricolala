import {
	isRecord,
	isTriageConfidence,
	isTriageVerdict,
	readNonEmptyString,
	readStringArray,
	shortPaperId,
	type ResearchTopicFindings,
	type TriageFinding,
} from "./types";
import { plainText } from "./untrusted-text";

export const MAX_FINDINGS_PER_TOPIC = 3;

function snippet(text: string): string {
	const compact = text.replace(/\s+/g, " ").trim();
	return compact.length > 200 ? `${compact.slice(0, 200)}…` : compact;
}

/** Accepts plain JSON and JSON wrapped in a Markdown code fence or prose. */
export function extractJsonObject(text: string): unknown {
	const trimmed = text.trim();
	const unfenced = trimmed
		.replace(/^```(?:json)?\s*/i, "")
		.replace(/\s*```$/i, "")
		.trim();
	const start = unfenced.indexOf("{");
	const end = unfenced.lastIndexOf("}");
	const candidates = [unfenced];
	if (start !== -1 && end > start) {
		candidates.push(unfenced.slice(start, end + 1));
	}

	for (const candidate of candidates) {
		try {
			const parsed: unknown = JSON.parse(candidate);
			if (isRecord(parsed)) {
				return parsed;
			}
		} catch {
			// Try the next candidate.
		}
	}
	throw new Error(`Model did not return a JSON object: ${snippet(text)}`);
}

function truncate(value: string, max: number): string {
	return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/**
 * Validates model output against the topic's real assumptions, paths and paper ids, so
 * a hallucinated citation or path never reaches an issue.
 */
export function parseTriageResponse(
	payload: unknown,
	topic: ResearchTopicFindings,
	maxFindings = MAX_FINDINGS_PER_TOPIC,
): TriageFinding[] {
	if (!isRecord(payload) || !Array.isArray(payload.findings)) {
		throw new Error("Model response has no findings array");
	}
	const rawFindings = payload.findings;

	const allowedAssumptions = new Set(topic.assumptions);
	const allowedPaths = new Set(topic.codePaths);
	const allowedPaperIds = new Set(
		topic.queries.flatMap((query) =>
			query.papers.map((paper) => shortPaperId(paper)),
		),
	);

	const findings: TriageFinding[] = [];
	for (const rawFinding of rawFindings) {
		if (findings.length >= maxFindings) {
			break;
		}
		if (!isRecord(rawFinding)) {
			continue;
		}
		const kind = rawFinding.kind;
		const confidence = rawFinding.confidence;
		if (!isTriageVerdict(kind) || kind === "noise") {
			continue;
		}
		if (!isTriageConfidence(confidence)) {
			continue;
		}
		const title = readNonEmptyString(rawFinding.title);
		const summary = readNonEmptyString(rawFinding.summary);
		const evidence = readNonEmptyString(rawFinding.evidence);
		const suggestedAction = readNonEmptyString(rawFinding.suggestedAction);
		if (!title || !summary || !evidence || !suggestedAction) {
			continue;
		}

		const paperIds = (readStringArray(rawFinding.paperIds) ?? []).filter(
			(paperId) => allowedPaperIds.has(paperId),
		);
		if (paperIds.length === 0) {
			continue;
		}

		const affectedAssumptions = (
			readStringArray(rawFinding.affectedAssumptions) ?? []
		).filter((assumption) => allowedAssumptions.has(assumption));
		const codePaths = (readStringArray(rawFinding.codePaths) ?? []).filter(
			(path) => allowedPaths.has(path),
		);

		findings.push({
			topicId: topic.topicId,
			kind,
			confidence,
			title: truncate(plainText(title), 140),
			summary: truncate(plainText(summary), 1200),
			evidence: truncate(plainText(evidence), 1500),
			affectedAssumptions:
				affectedAssumptions.length > 0
					? affectedAssumptions
					: [...topic.assumptions],
			codePaths: codePaths.length > 0 ? codePaths : [...topic.codePaths],
			suggestedAction: truncate(plainText(suggestedAction), 900),
			paperIds: [...new Set(paperIds)],
		});
	}
	return findings;
}
