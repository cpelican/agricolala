// Paper metadata and model output are written by third parties. Everything here turns
// that text into something safe to log or to place in a public GitHub issue.

const ZERO_WIDTH_SPACE = "​";

/** One line of text: no newlines, control/format characters or lone surrogates. */
export function plainText(value: string): string {
	return value.replace(/[\s\p{Cc}\p{Cf}\p{Cs}]+/gu, " ").trim();
}

/**
 * Renders external text literally in GitHub Markdown: no links, images, HTML, hidden
 * comments, code, @mentions, issue references or automatic links.
 */
export function escapeMarkdown(value: string): string {
	return plainText(value)
		.replace(/[\\`*_[\]!|~]/g, "\\$&")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/[@#]|:(?=\/\/)|www(?=\.)/gi, `$&${ZERO_WIDTH_SPACE}`);
}

/** DOI link whose path cannot close a Markdown link or leave doi.org. */
export function doiUrl(doi: string): string {
	const path = plainText(doi)
		.split("/")
		.map((segment) =>
			encodeURIComponent(segment).replace(
				/[()]/g,
				(character) => `%${character.charCodeAt(0).toString(16)}`,
			),
		)
		.join("/");
	return `https://doi.org/${path}`;
}

/** JSON for an HTML comment: `<` and `>` are escaped so a value cannot close it. */
export function commentSafeJson(value: unknown): string {
	return JSON.stringify(value)
		.replace(/</g, "\\u003c")
		.replace(/>/g, "\\u003e");
}
