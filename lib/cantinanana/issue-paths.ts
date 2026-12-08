import type { ZodError } from "zod";

/** The fields a form has to show an error next to: "name", "details.yeast.dose"… */
export const getIssuePaths = (error: ZodError) =>
	new Set(error.issues.map((issue) => issue.path.join(".")));

/** The text of the first refused path among the keys of `texts`, if any. */
export const getErrorText = (
	errors: ReadonlySet<string>,
	texts: Record<string, string>,
) => Object.entries(texts).find(([path]) => errors.has(path))?.[1];
