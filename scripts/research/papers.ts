import {
	shortPaperId,
	type ResearchPaper,
	type ResearchTopicFindings,
	type TriageFinding,
} from "./types";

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

export function renderPaperCitation(paper: ResearchPaper): string {
	const doiDetail =
		paper.doi && !paper.url.includes("doi.org")
			? `DOI [${paper.doi}](https://doi.org/${paper.doi})`
			: null;
	const details = [
		paper.venue,
		paper.publishedOn ?? (paper.year === null ? null : String(paper.year)),
		doiDetail,
	].filter((detail): detail is string => detail !== null);
	const suffix = details.length > 0 ? ` — ${details.join(", ")}` : "";
	return `- [${paper.title}](${paper.url})${suffix}`;
}
