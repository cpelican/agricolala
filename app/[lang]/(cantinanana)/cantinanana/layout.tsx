import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/app/providers";
import { LayoutWithHeader } from "@/components/layout/layout-with-header";
import { requireCantinananaAccess } from "@/lib/cantinanana/require-access";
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
	const locale = getLanguageAsLocale((await params).lang);
	await requireCantinananaAccess(locale);

	return (
		<Providers locale={locale}>
			<LayoutWithHeader app="cantinanana">{children}</LayoutWithHeader>
		</Providers>
	);
}
