"use client";

import { FermentationAdditionKind, FermentationStandard } from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import {
	ADVISED_ADDITIONS,
	type AdvisedAddition,
} from "@/lib/cantinanana/advice-levels";
import { fillText } from "@/lib/cantinanana/format";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import type { AdditionForm, VatAddition } from "./addition-form";
import { Warning } from "./advice-notes";

type CellarTexts = TranslationType["cantinanana"];

/** "Record: Yeast hulls", on the advice's button and as the title of its dialog. */
export const getRecordLabel = (advised: AdvisedAddition, texts: CellarTexts) =>
	fillText(texts.advice.record, {
		kind:
			advised === "FRESH_LEES"
				? texts.advice.freshLees
				: texts.additionKinds[ADVISED_ADDITIONS[advised].kind],
	});

export const getNewTitle = (
	advised: AdvisedAddition | undefined,
	texts: CellarTexts,
) => (advised ? getRecordLabel(advised, texts) : texts.additions.newTitle);

/** What recording from an advice already answers. */
export const getPrefilledForm = (
	advised: AdvisedAddition | undefined,
	texts: CellarTexts,
): Partial<AdditionForm> =>
	advised
		? {
				kind: ADVISED_ADDITIONS[advised].kind,
				productName: advised === "FRESH_LEES" ? texts.advice.freshLees : "",
				isOrganic: advised === "RESTART_YEAST" || advised === "ORGANIC_YEAST",
			}
		: {};

/** What saving does to the vat's Demeter certification, when it can do something. */
export function DemeterWarning({
	vat,
	kind,
	addition,
	advised,
}: {
	vat: { standard: FermentationStandard };
	kind: FermentationAdditionKind;
	addition?: VatAddition;
	advised?: AdvisedAddition;
}) {
	const { advice } = useTranslations().translations.cantinanana;
	if (vat.standard === FermentationStandard.ORGANIC) {
		return addition?.adviceLevel === FermentationStandard.ORGANIC ? (
			<Warning>{advice.staysOrganic}</Warning>
		) : null;
	}
	if (
		advised &&
		ADVISED_ADDITIONS[advised].level === FermentationStandard.ORGANIC
	) {
		return <Warning>{advice.followWarning}</Warning>;
	}
	return kind === FermentationAdditionKind.YEAST ? (
		<Warning>{advice.yeastWarning}</Warning>
	) : null;
}
