import type React from "react";
import { Suspense } from "react";
import { Providers } from "@/app/providers";
import { ApprovedUserGate } from "@/components/auth/approved-user-gate";
import { LayoutWithHeader } from "@/components/layout/layout-with-header";
import { CachedDataWrapper } from "@/components/layout/cached-data-wrapper";
import { LayoutMainSkeleton } from "@/components/layout/layout-main-skeleton";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export default async function Layout({
	children,
	params,
}: {
	children: React.ReactNode;
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;

	return (
		<ApprovedUserGate locale={getLanguageAsLocale(lang)}>
			<Providers>
				<LayoutWithHeader app="agricolala">
					<Suspense fallback={<LayoutMainSkeleton />}>
						<CachedDataWrapper>{children}</CachedDataWrapper>
					</Suspense>
				</LayoutWithHeader>
			</Providers>
		</ApprovedUserGate>
	);
}
