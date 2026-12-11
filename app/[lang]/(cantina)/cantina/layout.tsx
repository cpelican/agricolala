import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/app/providers";
import { LayoutWithHeader } from "@/components/layout/layout-with-header";
import { requireCantinaAccess } from "@/lib/cantina/require-access";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export const metadata: Metadata = {
	title: "Cantina - Agricolala",
	description: "Follow your fermentations, vat by vat",
};

export default async function CantinaLayout({
	children,
	params,
}: {
	children: ReactNode;
	params: Promise<{ lang: string }>;
}) {
	const locale = getLanguageAsLocale((await params).lang);
	await requireCantinaAccess(locale);

	return (
		<Providers locale={locale}>
			<LayoutWithHeader section="cantina">{children}</LayoutWithHeader>
		</Providers>
	);
}
