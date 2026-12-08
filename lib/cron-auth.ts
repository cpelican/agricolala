import "server-only";

/**
 * Checks the `Authorization` header of a cron request. Without CRON_SECRET nobody gets in:
 * comparing with the missing value would accept "Bearer undefined".
 */
export function isCronRequestAuthorized(authorization: string | null) {
	const secret = process.env.CRON_SECRET;
	return !!secret && authorization === `Bearer ${secret}`;
}
