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
				isOrganic: advised === "ORGANIC_YEAST",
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
		const madeOrganic =
			addition?.kind === FermentationAdditionKind.YEAST ||
			addition?.adviceLevel === FermentationStandard.ORGANIC;
		return madeOrganic ? <Warning>{advice.staysOrganic}</Warning> : null;
	}
	const makesOrganic =
		kind === FermentationAdditionKind.YEAST ||
		(advised &&
			ADVISED_ADDITIONS[advised].level === FermentationStandard.ORGANIC);
	return makesOrganic ? <Warning>{advice.followWarning}</Warning> : null;
}
