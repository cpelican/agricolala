import { NewVatButton } from "@/components/cantinanana/new-vat-button";
import { VatList } from "@/components/cantinanana/vat-list";
import { VatsEmptyState } from "@/components/cantinanana/vats-empty-state";
import { Header } from "@/components/layout/header";
import {
	getDefaultMustWeightUnit,
	getFermentations,
} from "@/lib/cantinanana/data-fetcher";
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
	const session = await requireCantinananaAccess(locale);
	const texts = tServer(locale).cantinanana;
	const [vats, defaultUnit] = await Promise.all([
		getFermentations(session.user.id),
		getDefaultMustWeightUnit(session.user.id),
	]);
	const newVatButton = <NewVatButton defaultUnit={defaultUnit} />;

	return (
		<>
			<Header title={texts.vats.title} />
			{vats.length === 0 ? (
				<VatsEmptyState
					title={texts.vats.emptyTitle}
					description={texts.vats.emptyDescription}
				>
					{newVatButton}
				</VatsEmptyState>
			) : (
				<>
					<div className="px-4 pb-6">{newVatButton}</div>
					<VatList vats={vats} now={new Date()} locale={locale} texts={texts} />
				</>
			)}
		</>
	);
}
