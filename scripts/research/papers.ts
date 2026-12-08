import {
	shortPaperId,
	type ResearchPaper,
	type ResearchTopicFindings,
	type TriageFinding,
} from "./types";
import { doiUrl, escapeMarkdown } from "./untrusted-text";

/** Stable key for the hidden paper marker and for cross-issue dedupe. */
export function paperKey(paper: ResearchPaper): string {
	return paper.doi
		? `doi:${paper.doi.toLowerCase()}`
		: `id:${shortPaperId(paper)}`;
}

export function allPapers(topic: ResearchTopicFindings): ResearchPaper[] {
	return topic.queries.flatMap((query) => query.papers);
}

export function papersForFinding(
	finding: TriageFinding,
	topics: ResearchTopicFindings[],
): ResearchPaper[] {
	const topic = topics.find(
		(candidate) => candidate.topicId === finding.topicId,
	);
	if (!topic) {
		return [];
	}
	const byShortId = new Map(
		allPapers(topic).map((paper) => [shortPaperId(paper), paper]),
	);
	const papers: ResearchPaper[] = [];
	for (const paperId of finding.paperIds) {
		const paper = byShortId.get(paperId);
		if (paper) {
			papers.push(paper);
		}
	}
	return papers;
}

/** The only hosts a citation may link to: doi.org, or openalex.org without a DOI. */
function citationUrl(paper: ResearchPaper): string | null {
	if (paper.doi) {
		return doiUrl(paper.doi);
	}
	const shortId = shortPaperId(paper);
	return /^W\d+$/.test(shortId) ? `https://openalex.org/${shortId}` : null;
}

export function renderPaperCitation(paper: ResearchPaper): string {
	const url = citationUrl(paper);
	const title = escapeMarkdown(paper.title);
	const details = [
		paper.venue,
		paper.publishedOn ?? (paper.year === null ? null : String(paper.year)),
	]
		.filter((detail): detail is string => detail !== null)
		.map(escapeMarkdown);
	const suffix = details.length > 0 ? ` — ${details.join(", ")}` : "";
	return `- ${url ? `[${title}](${url})` : title}${suffix}`;
}
