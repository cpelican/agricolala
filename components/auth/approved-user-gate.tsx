import type { ReactNode } from "react";
import { AccessPending } from "@/components/auth/access-pending";
import { requireAuth } from "@/lib/auth-utils";
import type { Locale } from "@/lib/i18n/locale";

/** Session check shared by the layouts of both apps: signed-out visitors go to sign-in,
 * accounts not opened yet get the waiting screen, approved users get `children`. */
export async function ApprovedUserGate({
	locale,
	children,
}: {
	locale: Locale;
	children: ReactNode;
}) {
	const session = await requireAuth();

	// New accounts are opened by hand: until then, explain why and let them introduce themselves.
	if (!session.user.isAuthorized) {
		return (
			<AccessPending
				locale={locale}
				userId={session.user.id}
				email={session.user.email ?? ""}
			/>
		);
	}

	return children;
}
