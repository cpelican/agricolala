import { type ReactNode, Suspense } from "react";
import { TosCheck } from "@/components/legal/tos-check";
import { Toaster } from "@/components/ui/toaster";
import { TranslationsProvider } from "@/contexts/translations-context";
import type { Locale } from "@/lib/i18n/locale";
import { getClientDictionary } from "@/lib/i18n/server";

export function Providers({
	children,
	locale,
}: {
	children: ReactNode;
	locale: Locale;
}) {
	return (
		<TranslationsProvider
			locale={locale}
			translations={getClientDictionary(locale)}
		>
			{children}
			{/* Streamed, so the page does not wait for this query. */}
			<Suspense fallback={null}>
				<TosCheck locale={locale} />
			</Suspense>
			<Toaster />
		</TranslationsProvider>
	);
}
