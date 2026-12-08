import type { ZodError } from "zod";

/** The fields a form has to show an error next to: "name", "details.yeast.dose"… */
export const getIssuePaths = (error: ZodError) =>
	new Set(error.issues.map((issue) => issue.path.join(".")));
