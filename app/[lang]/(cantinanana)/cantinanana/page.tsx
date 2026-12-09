import { NewVatButton } from "@/components/cantinanana/new-vat-button";
import { PiedDeCuveReminder } from "@/components/cantinanana/pied-de-cuve-reminder";
import { VatList } from "@/components/cantinanana/vat-list";
import { Header } from "@/components/layout/header";
import { EmptyState } from "@/components/ui/empty-state";
import {
	getDefaultMustWeightUnit,
	getSeasonFermentations,
} from "@/lib/cantinanana/data-fetcher";
import { getPiedDeCuveReminder } from "@/lib/cantinanana/pied-de-cuve-reminder";
import { requireCantinananaAccess } from "@/lib/cantinanana/require-access";
import { getFirstFloweringOfYear } from "@/lib/data-fetcher";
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
	const now = new Date();
	const [{ vintage, vats }, defaultUnit, flowering] = await Promise.all([
		getSeasonFermentations(session.user.id),
		getDefaultMustWeightUnit(session.user.id),
		getFirstFloweringOfYear(session.user.id, now),
	]);
	// Once a vat of this year exists, the harvest has begun.
	const hasHarvested = vintage === now.getFullYear();
	const reminder = hasHarvested ? null : getPiedDeCuveReminder(flowering, now);

	return (
		<>
			<Header
				eyebrow={texts.vats.eyebrow.replace(
					"{year}",
					String(vintage ?? now.getFullYear()),
				)}
				title={texts.vats.title}
			/>
			{flowering && reminder && (
				<PiedDeCuveReminder
					harvestOn={reminder.harvestOn}
					flowering={flowering}
				/>
			)}
			{vats.length === 0 ? (
				<EmptyState
					title={texts.vats.emptyTitle}
					description={texts.vats.emptyDescription}
				>
					<NewVatButton defaultUnit={defaultUnit} isFloating={false} />
				</EmptyState>
			) : (
				<>
					<VatList vats={vats} now={now} />
					<NewVatButton defaultUnit={defaultUnit} isFloating />
				</>
			)}
		</>
	);
}
