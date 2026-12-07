const HOME_PATH = "/";
const PLACEHOLDER_ORIGIN = "http://callback.invalid";
// Not pages to come back to: they include signing out and the sign-in page itself.
const NOT_A_PAGE = /^\/(api|auth)(\/|$)/i;
const ABSOLUTE_URL = /^https?:\/\//i;

/** The page to open after sign-in, from the `callbackUrl` of the sign-in URL: a path when
 * the proxy adds it, an absolute URL when NextAuth does (after a failed Google sign-in).
 * Anyone can write that URL, so the result is always a path of this site. */
export function getCallbackPath(
	callbackUrl: string | string[] | undefined,
): string {
	if (typeof callbackUrl !== "string") {
		return HOME_PATH;
	}
	// Only its path is kept, so an absolute URL never leads to another site.
	const isAbsolute = ABSOLUTE_URL.test(callbackUrl);
	if (!isAbsolute && !callbackUrl.startsWith("/")) {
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
	if (!isAbsolute && origin !== PLACEHOLDER_ORIGIN) {
		return HOME_PATH;
	}
	// "/.//host" is on this origin, but its normalized path "//host" is not.
	if (pathname.startsWith("//")) {
		return HOME_PATH;
	}
	if (NOT_A_PAGE.test(pathname)) {
		return HOME_PATH;
	}
	return `${pathname}${search}${hash}`;
}
