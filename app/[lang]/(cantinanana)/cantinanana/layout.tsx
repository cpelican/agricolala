import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/app/providers";
import { ApprovedUserGate } from "@/components/auth/approved-user-gate";
import { LayoutWithHeader } from "@/components/layout/layout-with-header";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export const metadata: Metadata = {
	title: "Cantinanana - Cellar Management",
	description: "Follow your fermentations, vat by vat",
};

export default async function CantinananaLayout({
	children,
	params,
}: {
	children: ReactNode;
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;

	return (
		<ApprovedUserGate locale={getLanguageAsLocale(lang)}>
			<Providers>
				<LayoutWithHeader app="cantinanana">{children}</LayoutWithHeader>
			</Providers>
		</ApprovedUserGate>
	);
}
