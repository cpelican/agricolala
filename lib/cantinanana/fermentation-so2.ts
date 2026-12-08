import {
	type Fermentation,
	type FermentationAddition,
	FermentationAdditionKind,
	type FermentationStandard,
	GrapeHealth,
	type WineColor,
} from "@prisma/client";
import type { Dose } from "./dose";

// How much SO₂ a vat can still take (see design-docs/fermentation.md, "SO₂ timing and limit").

/**
 * Most total SO₂ in a dry wine, in mg/L.
 * Biodynamic, below 5 g/L of sugar: International Demeter Biodynamic Standard for 2026, §7.12,
 * https://demeter.net/wp-content/uploads/2025/11/2026_Int_Dem_bio_Standard_eng.pdf
 * Organic, below 2 g/L of sugar: Ceres (2022), Reg. (EU) 2018/848,
 * https://www.ceres-cert.de/docs/transfer/3-2-737_EN.pdf
 */
const SO2_LIMIT_MG_L: Record<
	FermentationStandard,
	Record<WineColor, number>
> = {
	BIODYNAMIC: { WHITE: 140, ROSE: 140, RED: 100 },
	ORGANIC: { WHITE: 150, ROSE: 150, RED: 100 },
};

/** From this share of the limit, the app suggests adding no more (proposal). */
const NEAR_LIMIT_PERCENT = 80;

/** 1 g/hL = 10 mg/L. */
const MG_L_PER_G_HL = 10;

/** One dose at the end of fermentation, in g/hL (Réussir Vigne, April 2025). */
export const END_SO2_DOSE: Dose = { min: 4, max: 6 };

/** SO₂ at crush, in g/hL, for those who want it (Réussir Vigne, April 2025). */
export const CRUSH_SO2_DOSE: Record<GrapeHealth, Dose> = {
	[GrapeHealth.HEALTHY]: { min: 4, max: 4 },
	[GrapeHealth.SOME_ROT]: { min: 5, max: 6 },
	[GrapeHealth.MUCH_ROT]: { min: 5, max: 6 },
};

type So2Vat = Pick<Fermentation, "standard" | "color"> & {
	additions: Pick<FermentationAddition, "kind" | "dose">[];
};

/**
 * The SO₂ recorded so far against the vat's limit. The real total is higher: yeasts make SO₂
 * too, and an addition saved without its dose counts for nothing.
 */
export function getSo2Budget({ standard, color, additions }: So2Vat) {
	const doses = additions
		.filter(({ kind }) => kind === FermentationAdditionKind.SO2)
		.map(({ dose }) => dose);
	const sum = doses.reduce<number>((total, dose) => total + (dose ?? 0), 0);
	const addedMgL = Number((sum * MG_L_PER_G_HL).toFixed(3));
	const limitMgL = SO2_LIMIT_MG_L[standard][color];

	return {
		addedMgL,
		limitMgL,
		hasSo2: doses.length > 0,
		hasUnknownDose: doses.includes(null),
		isNearLimit: addedMgL * 100 >= limitMgL * NEAR_LIMIT_PERCENT,
		isOverLimit: addedMgL > limitMgL,
	};
}
type So2Budget = ReturnType<typeof getSo2Budget>;

/** More SO₂ can be suggested: what is in the vat is known, and not near the limit. */
export const canSuggestSo2 = ({ isNearLimit, hasUnknownDose }: So2Budget) =>
	!isNearLimit && !hasUnknownDose;

/** The usual dose, made smaller if it would take the sum over the limit. Null for none. */
export function capSo2Dose(usual: Dose, budget: So2Budget): Dose | null {
	if (!canSuggestSo2(budget)) {
		return null;
	}
	// Whole mg/L, so tenths of g/hL, rounded down.
	const room = Math.floor(budget.limitMgL - budget.addedMgL) / MG_L_PER_G_HL;
	return { min: Math.min(usual.min, room), max: Math.min(usual.max, room) };
}
