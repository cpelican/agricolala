import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Providers } from "@/app/providers";
import { LayoutWithHeader } from "@/components/layout/layout-with-header";
import { requireAuth } from "@/lib/auth-utils";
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
	const session = await requireAuth();

	// Agricolala's home explains to new accounts why they have to wait.
	if (!session.user.isAuthorized) {
		redirect(`/${getLanguageAsLocale(lang)}`);
	}

	return (
		<Providers>
			<LayoutWithHeader app="cantinanana">{children}</LayoutWithHeader>
		</Providers>
	);
}
