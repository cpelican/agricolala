import "server-only";

/**
 * Cantinanana is in beta: only the emails in CANTINANANA_BETA_EMAILS (comma-separated)
 * can open it or see the app switcher. Without the variable, nobody can.
 *
 * To open it to everyone, delete this file and remove what `npm run tsc` then reports.
 */
export function isInCantinananaBeta(email: string | null | undefined) {
	if (!email) {
		return false;
	}
	const betaEmails = (process.env.CANTINANANA_BETA_EMAILS ?? "")
		.split(",")
		.map((betaEmail) => betaEmail.trim().toLowerCase());
	return betaEmails.includes(email.toLowerCase());
}
