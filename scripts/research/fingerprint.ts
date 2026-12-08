import { createHash } from "node:crypto";
import type { TriageFinding } from "./types";

/** Punctuation/spacing-insensitive title key, including CJK characters. */
export function normalizeTitle(title: string): string {
	return title
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9\u4e00-\u9fff]+/g, " ")
		.trim();
}

/** Stable marker stored in an issue body, so later runs can skip the same finding. */
export function findingFingerprint(
	finding: Pick<TriageFinding, "topicId" | "kind" | "title">,
): string {
	return createHash("sha256")
		.update(
			`${finding.topicId}|${finding.kind}|${normalizeTitle(finding.title)}`,
		)
		.digest("hex")
		.slice(0, 16);
}

/** One digest per scan month, used by the no-model fallback. */
export function digestFingerprint(generatedAt: string): string {
	return createHash("sha256")
		.update(`digest|${generatedAt.slice(0, 7)}`)
		.digest("hex")
		.slice(0, 16);
}

export function fingerprintMarker(fingerprint: string): string {
	return `<!-- research-fingerprint: ${fingerprint} -->`;
}

/** Extracts every fingerprint marker found in issue bodies. */
export function extractFingerprints(body: string): string[] {
	const matches = body.matchAll(
		/<!-- research-fingerprint: ([a-f0-9]{16}) -->/g,
	);
	return Array.from(matches, (match) => match[1]);
}
