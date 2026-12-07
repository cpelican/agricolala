const HOME_PATH = "/";
const PLACEHOLDER_ORIGIN = "http://callback.invalid";
// Not pages to come back to: they include signing out and the sign-in page itself.
const NOT_A_PAGE = /^\/(api|auth)(\/|$)/i;

/** The page to open after sign-in, from the `callbackUrl` the proxy adds to the sign-in
 * URL. Anyone can write that URL, so only paths of this site are accepted. */
export function getCallbackPath(
	callbackUrl: string | string[] | undefined,
): string {
	if (typeof callbackUrl !== "string" || !callbackUrl.startsWith("/")) {
		return HOME_PATH;
	}
	if (!URL.canParse(callbackUrl, PLACEHOLDER_ORIGIN)) {
		return HOME_PATH;
	}
	// Parsed like a browser would: "//host" and "/\host" are other sites, not paths.
	const { origin, pathname, search, hash } = new URL(
		callbackUrl,
		PLACEHOLDER_ORIGIN,
	);
	// "/.//host" is on this origin, but its normalized path "//host" is not.
	if (origin !== PLACEHOLDER_ORIGIN || pathname.startsWith("//")) {
		return HOME_PATH;
	}
	if (NOT_A_PAGE.test(pathname)) {
		return HOME_PATH;
	}
	return `${pathname}${search}${hash}`;
}
