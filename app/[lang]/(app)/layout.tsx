import type React from "react";
import { Suspense } from "react";
import { Providers } from "@/app/providers";
import { AccessPending } from "@/components/auth/access-pending";
import { LayoutWithHeader } from "@/components/layout/layout-with-header";
import { CachedDataWrapper } from "@/components/layout/cached-data-wrapper";
import { LayoutMainSkeleton } from "@/components/layout/layout-main-skeleton";
import { requireAuth } from "@/lib/auth-utils";
import { isInCantinananaBeta } from "@/lib/cantinanana-beta";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export default async function Layout({
	children,
	params,
}: {
	children: React.ReactNode;
	params: Promise<{ lang: string }>;
}) {
	const locale = getLanguageAsLocale((await params).lang);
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

	return (
		<Providers locale={locale}>
			<LayoutWithHeader
				app="agricolala"
				canSwitchApps={isInCantinananaBeta(session.user.email)}
			>
				<Suspense fallback={<LayoutMainSkeleton />}>
					<CachedDataWrapper>{children}</CachedDataWrapper>
				</Suspense>
			</LayoutWithHeader>
		</Providers>
	);
}
