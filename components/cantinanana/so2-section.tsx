"use client";

import { Card } from "@/components/ui/card";
import { useTranslations } from "@/contexts/translations-context";
import { DEMETER, EU_ORGANIC, OIV_SO2 } from "@/lib/cantinanana/advice-sources";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import type { FermentationPhase } from "@/lib/cantinanana/fermentation-advice";
import { getSo2Budget } from "@/lib/cantinanana/fermentation-so2";
import { fillText, formatNumber } from "@/lib/cantinanana/format";
import { cn } from "@/lib/utils";
import { ADVICE_TEXT, AdviceSources, Warning } from "./advice-notes";

/** The SO₂ recorded against the limit. Left out until the vat has some or ferments. */
export function So2Section({
	vat,
	phase,
}: {
	vat: FermentationDetail;
	phase: FermentationPhase;
}) {
	const { translations, locale } = useTranslations();
	const { so2, standards } = translations.cantinanana;
	const budget = getSo2Budget(vat);
	if (!budget.hasSo2 && phase === "BEFORE") {
		return null;
	}
	const standard = standards[vat.standard];
	const share = Math.min(budget.addedMgL / budget.limitMgL, 1);

	return (
		<Card className="flex flex-col gap-2 p-4">
			<h2 className="m-0 text-lg leading-6 font-semibold">{so2.title}</h2>
			<p className="m-0 text-base leading-6 font-semibold tabular-nums">
				{fillText(so2.amount, {
					added: formatNumber(budget.addedMgL, locale),
					limit: formatNumber(budget.limitMgL, locale),
				})}
			</p>
			<div aria-hidden="true" className="h-2 rounded-full bg-muted">
				<div
					className={cn(
						"h-full rounded-full",
						budget.isNearLimit ? "bg-warning" : "bg-primary",
					)}
					style={{ width: `${share * 100}%` }}
				/>
			</div>
			{budget.isOverLimit && (
				<Warning>{fillText(so2.overLimit, { standard })}</Warning>
			)}
			{budget.isNearLimit && !budget.isOverLimit && (
				<Warning>{so2.nearLimit}</Warning>
			)}
			{budget.hasUnknownDose && <Warning>{so2.missingDose}</Warning>}
			{phase === "DURING" && <p className={ADVICE_TEXT}>{so2.during}</p>}
			<p className="m-0 text-xs leading-4 text-neutral-600">
				{fillText(so2.explanation, { standard })}
			</p>
			<AdviceSources sources={[OIV_SO2, DEMETER, EU_ORGANIC]} />
		</Card>
	);
}
