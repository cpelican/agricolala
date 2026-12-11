import "server-only";

/**
 * Cantina is in beta: only the emails in CANTINA_BETA_EMAILS (comma-separated)
 * can open it or see the section menu. Without the variable, nobody can.
 *
 * To open it to everyone, delete this file and remove what `npm run tsc` then reports.
 */
export function isInCantinaBeta(email: string | null | undefined) {
	if (!email) {
		return false;
	}
	const betaEmails = (process.env.CANTINA_BETA_EMAILS ?? "")
		.split(",")
		.map((betaEmail) => betaEmail.trim().toLowerCase());
	return betaEmails.includes(email.toLowerCase());
}
