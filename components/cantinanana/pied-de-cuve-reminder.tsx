"use client";

import { FermentationStandard } from "@prisma/client";
import { Card } from "@/components/ui/card";
import { ExperimentalLabel } from "@/components/ui/experimental-label";
import { useTranslations } from "@/contexts/translations-context";
import { PIED_DE_CUVE_SOURCES } from "@/lib/cantinanana/advice-sources";
import { fillText } from "@/lib/cantinanana/format";
import { DAYS_FROM_FLOWERING_TO_HARVEST } from "@/lib/cantinanana/pied-de-cuve-reminder";
import { ADVICE_TEXT, AdviceLevel, AdviceSources } from "./advice-notes";
import { useLocalDateFormat } from "./local-date";

/** Before the harvest: time to prepare a starter from the grower's own grapes. */
export function PiedDeCuveReminder({
	harvestOn,
	flowering,
}: {
	harvestOn: Date;
	flowering: { observedAt: Date; parcel: { name: string } };
}) {
	const { piedDeCuve } = useTranslations().translations.cantinanana;
	const { formatDay } = useLocalDateFormat();

	return (
		<section aria-label={piedDeCuve.title} className="px-4 pb-6">
			<Card className="flex max-w-2xl flex-col gap-2 p-4">
				<h2 className="m-0 text-lg leading-6 font-semibold">
					{piedDeCuve.title}
				</h2>
				<div className="flex flex-wrap gap-2">
					<AdviceLevel level={FermentationStandard.BIODYNAMIC} />
					<ExperimentalLabel />
				</div>
				<p className={ADVICE_TEXT}>
					{fillText(piedDeCuve.when, {
						harvest: formatDay(harvestOn),
						days: String(DAYS_FROM_FLOWERING_TO_HARVEST),
						parcel: flowering.parcel.name,
						flowering: formatDay(flowering.observedAt),
					})}
				</p>
				<p className={ADVICE_TEXT}>{piedDeCuve.how}</p>
				<AdviceSources sources={PIED_DE_CUVE_SOURCES} />
			</Card>
		</section>
	);
}
