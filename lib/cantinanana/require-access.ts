import "server-only";
import { redirect } from "next/navigation";
import { getAuthorizedSession, requireAuth } from "@/lib/auth-utils";
import { isInCantinananaBeta } from "@/lib/cantinanana-beta";
import type { Locale } from "@/lib/i18n/locale";

/**
 * Returns the session of a user who can open Cantinanana, or sends them to Agricolala's
 * home, which also explains to new accounts why they have to wait.
 *
 * Call it in every Cantinanana page, not only in the layout: Next.js does not render the
 * layout again when the browser asks for a page alone.
 */
export async function requireCantinananaAccess(locale: Locale) {
	const session = await requireAuth();

	if (!session.user.isAuthorized || !isInCantinananaBeta(session.user.email)) {
		redirect(`/${locale}`);
	}

	return session;
}

/**
 * For server actions: the same conditions as `requireCantinananaAccess` (signed in, approved,
 * in the beta), but returns null instead of redirecting, so each action picks its own error.
 */
export async function getCantinananaSession() {
	const session = await getAuthorizedSession();

	return session && isInCantinananaBeta(session.user.email) ? session : null;
}
