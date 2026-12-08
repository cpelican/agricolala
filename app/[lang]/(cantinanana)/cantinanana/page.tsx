import { NewVatButton } from "@/components/cantinanana/new-vat-button";
import { PiedDeCuveReminder } from "@/components/cantinanana/pied-de-cuve-reminder";
import { VatList } from "@/components/cantinanana/vat-list";
import { VatsEmptyState } from "@/components/cantinanana/vats-empty-state";
import { Header } from "@/components/layout/header";
import {
	getDefaultMustWeightUnit,
	getFermentations,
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
	const [vats, defaultUnit, flowering] = await Promise.all([
		getFermentations(session.user.id),
		getDefaultMustWeightUnit(session.user.id),
		getFirstFloweringOfYear(session.user.id, now),
	]);
	// Once a vat of this year exists, the harvest has begun.
	const hasHarvested = vats.some(
		({ vintage }) => vintage === now.getFullYear(),
	);
	const reminder = hasHarvested ? null : getPiedDeCuveReminder(flowering, now);
	const newVatButton = <NewVatButton defaultUnit={defaultUnit} />;

	return (
		<>
			<Header title={texts.vats.title} />
			{flowering && reminder && (
				<PiedDeCuveReminder
					harvestOn={reminder.harvestOn}
					flowering={flowering}
				/>
			)}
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
					<VatList vats={vats} now={now} />
				</>
			)}
		</>
	);
}
