import { VatsEmptyState } from "@/components/cantinanana/vats-empty-state";
import { Header } from "@/components/layout/header";
import { requireCantinananaAccess } from "@/lib/cantinanana/require-access";
import { getLanguageAsLocale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";

export default async function CantinananaHome({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;
	const locale = getLanguageAsLocale(lang);
	await requireCantinananaAccess(locale);
	const { vats } = tServer(locale).cantinanana;

	return (
		<>
			<Header title={vats.title} />
			<VatsEmptyState
				title={vats.emptyTitle}
				description={vats.emptyDescription}
			/>
		</>
	);
}
