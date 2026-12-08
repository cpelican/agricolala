import {
	DoseUnit,
	FermentationAdditionKind,
	type Prisma,
} from "@prisma/client";
import type z from "zod";
import {
	type additionSchema,
	hasDose,
	type So2Form,
} from "./fermentation-schemas";

// Potassium metabisulfite (K₂S₂O₅) gives at most 57.6 % of its weight as SO₂.
const SO2_SHARE_OF_METABISULFITE = 0.576;

/** The dose as SO₂, in the same unit, without floating-point noise. */
export function toSo2Dose(dose: number, form: So2Form) {
	return form === "METABISULFITE"
		? Number((dose * SO2_SHARE_OF_METABISULFITE).toFixed(4))
		: dose;
}

/** How much metabisulfite gives this much SO₂. */
export const toMetabisulfite = (so2: number) =>
	so2 / SO2_SHARE_OF_METABISULFITE;

/**
 * The row to save for an addition. Fields that do not apply to its kind are emptied, so
 * that changing the kind of a saved addition leaves nothing of the old one.
 */
export function toAdditionData({
	kind,
	addedAt,
	productName,
	dose,
	so2Form = "SO2",
	organic,
}: z.output<typeof additionSchema>) {
	const savedDose =
		dose === undefined || !hasDose(kind)
			? null
			: kind === FermentationAdditionKind.SO2
				? toSo2Dose(dose, so2Form)
				: dose;

	return {
		kind,
		addedAt,
		productName: productName ?? null,
		dose: savedDose,
		doseUnit:
			savedDose === null
				? null
				: kind === FermentationAdditionKind.PIED_DE_CUVE
					? DoseUnit.PERCENT_VOLUME
					: DoseUnit.G_PER_HL,
		organic: kind === FermentationAdditionKind.YEAST ? (organic ?? null) : null,
	} satisfies Prisma.FermentationAdditionCreateWithoutFermentationInput;
}

/**
 * Saving can need an answer first: Demeter does not allow the yeast, and the grower has not
 * said what the vat becomes. Returned, not thrown: production hides the text of errors.
 */
export type AdditionOutcome = "SAVED" | "ASK_STANDARD";
