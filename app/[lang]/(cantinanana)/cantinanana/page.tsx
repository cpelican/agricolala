import { VatsEmptyState } from "@/components/cantinanana/vats-empty-state";
import { Header } from "@/components/layout/header";
import { getLanguageAsLocale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";

export default async function CantinananaHome({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;
	const { vats } = tServer(getLanguageAsLocale(lang)).cantinanana;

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
