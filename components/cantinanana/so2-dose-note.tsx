"use client";

import { FermentationAdditionKind } from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import { toSo2Dose } from "@/lib/cantinanana/addition-data";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { getSo2Budget } from "@/lib/cantinanana/fermentation-so2";
import { fillText, formatNumber } from "@/lib/cantinanana/format";
import { parseDecimal } from "@/lib/cantinanana/parse-number";
import type { AdditionForm } from "./addition-form";
import { ADVICE_TEXT, Warning } from "./advice-notes";

/** Where the dose being typed takes the vat's SO₂, before it is saved. */
export function So2DoseNote({
	vat,
	form,
	editedId,
}: {
	vat: Pick<FermentationDetail, "standard" | "color" | "additions">;
	form: AdditionForm;
	/** The saved addition whose dose is being replaced. */
	editedId?: string;
}) {
	const { translations, locale } = useTranslations();
	const { so2, standards } = translations.cantinanana;
	const typed = parseDecimal(form.dose);
	const dose = typed && typed > 0 ? toSo2Dose(typed, form.so2Form) : 0;
	const budget = getSo2Budget({
		...vat,
		additions: [
			...vat.additions.filter(({ id }) => id !== editedId),
			{ kind: FermentationAdditionKind.SO2, dose },
		],
	});
	const sum = fillText(so2.withThis, {
		added: formatNumber(budget.addedMgL, locale),
		limit: formatNumber(budget.limitMgL, locale),
	});

	if (budget.isOverLimit) {
		const standard = standards[vat.standard];
		return (
			<Warning>{`${sum} ${fillText(so2.overLimit, { standard })}`}</Warning>
		);
	}
	return budget.isNearLimit ? (
		<Warning>{`${sum} ${so2.nearLimit}`}</Warning>
	) : (
		<p className={ADVICE_TEXT}>{sum}</p>
	);
}
