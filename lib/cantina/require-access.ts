import "server-only";
import { redirect } from "next/navigation";
import { getAuthorizedSession, requireAuth } from "@/lib/auth-utils";
import { isInCantinaBeta } from "@/lib/cantina-beta";
import type { Locale } from "@/lib/i18n/locale";

/**
 * Returns the session of a user who can open Cantina, or sends them to Agricolala's
 * home, which also explains to new accounts why they have to wait.
 *
 * Call it in every Cantina page, not only in the layout: Next.js does not render the
 * layout again when the browser asks for a page alone.
 */
export async function requireCantinaAccess(locale: Locale) {
	const session = await requireAuth();

	if (!session.user.isAuthorized || !isInCantinaBeta(session.user.email)) {
		redirect(`/${locale}`);
	}

	return session;
}

/**
 * For server actions: the same conditions as `requireCantinaAccess` (signed in, approved,
 * in the beta), but returns null instead of redirecting, so each action picks its own error.
 */
export async function getCantinaSession() {
	const session = await getAuthorizedSession();

	return session && isInCantinaBeta(session.user.email) ? session : null;
}
