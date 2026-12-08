import { type Fermentation, FermentationMode, WineColor } from "@prisma/client";

// What a normal fermentation looks like (see design-docs/fermentation.md,
// "Normal fermentation band"). Experimental: to tune on real curves.

/**
 * Share of the total drop done at each tenth of the fermentation's duration.
 * Read off the "optimal fermentation" curve (13 °Baumé to 0 in about 250 h):
 * AWRI, Fermentation calculator,
 * https://www.awri.com.au/industry_support/winemaking_resources/wine_fermentation/fermentation_calculator/
 */
const NORMAL_DROP_SHARE = [
	0, 0.04, 0.11, 0.23, 0.38, 0.53, 0.69, 0.82, 0.92, 0.96, 1,
] as const;

/** Density of a dry wine, where the band ends. The BNIC follow-up sheet goes down to 0.990. */
export const DRY_DENSITY = 0.995;

/**
 * How long each mode can take to start once the must is in the vat, in hours. Proposals:
 * spontaneous starts took up to about 4 days in López et al. 2000, and 7 to 10 days or more
 * at UC Davis.
 */
export const START_WINDOW_HOURS: Record<FermentationMode, number> = {
	[FermentationMode.INOCULATED]: 48,
	[FermentationMode.PIED_DE_CUVE]: 72,
	[FermentationMode.SPONTANEOUS]: 120,
};

type DaysToDry = { fastest: number; slowest: Record<FermentationMode, number> };

// Fastest: iDealwine. Slowest with selected yeast: Winegrowers Supplies. Spontaneous: a week
// more than with added yeast (UC Davis). Pied de cuve: proposal, between the two.
const WHITE_DAYS_TO_DRY: DaysToDry = {
	fastest: 10,
	slowest: {
		[FermentationMode.INOCULATED]: 42,
		[FermentationMode.PIED_DE_CUVE]: 45,
		[FermentationMode.SPONTANEOUS]: 49,
	},
};

export const DAYS_TO_DRY: Record<WineColor, DaysToDry> = {
	[WineColor.WHITE]: WHITE_DAYS_TO_DRY,
	// Proposal: no source found for rosés.
	[WineColor.ROSE]: WHITE_DAYS_TO_DRY,
	// 7 to 14 days: Winegrowers Supplies and AWRI. The other modes as for whites.
	[WineColor.RED]: {
		fastest: 7,
		slowest: {
			[FermentationMode.INOCULATED]: 14,
			[FermentationMode.PIED_DE_CUVE]: 17,
			[FermentationMode.SPONTANEOUS]: 21,
		},
	},
};

/** Typical temperatures in °C. White and red: Vinetur 2023. Rosé: proposal. */
export const TEMPERATURE_RANGE: Record<
	WineColor,
	{ min: number; max: number }
> = {
	[WineColor.WHITE]: { min: 12, max: 18 },
	[WineColor.ROSE]: { min: 14, max: 20 },
	[WineColor.RED]: { min: 20, max: 28 },
};

/** Share of the drop done at a point of the fermentation, from 0 (start) to 1 (dry). */
function getDropShare(progress: number) {
	const position =
		Math.min(Math.max(progress, 0), 1) * (NORMAL_DROP_SHARE.length - 1);
	const before = Math.floor(position);
	const from = NORMAL_DROP_SHARE[before];
	const to = NORMAL_DROP_SHARE[before + 1] ?? from;
	return from + (to - from) * (position - before);
}

/**
 * The fastest and the slowest normal density over time, from the first must weight, on the
 * day the vat was filled, to dry. The points are where either curve bends: straight lines
 * join them.
 * Empty when the first must weight is already that of a dry wine.
 */
export function getNormalBand(
	{ color, mode }: Pick<Fermentation, "color" | "mode">,
	firstDensity: number,
) {
	if (firstDensity <= DRY_DENSITY) {
		return [];
	}
	const { fastest, slowest } = DAYS_TO_DRY[color];
	const delay = START_WINDOW_HOURS[mode] / 24;
	const slowestDrop = slowest[mode] - delay;
	const densityAfter = (progress: number) =>
		firstDensity - getDropShare(progress) * (firstDensity - DRY_DENSITY);

	const tenths = NORMAL_DROP_SHARE.map(
		(_, index) => index / (NORMAL_DROP_SHARE.length - 1),
	);
	const days = new Set([
		...tenths.map((tenth) => tenth * fastest),
		...tenths.map((tenth) => delay + tenth * slowestDrop),
	]);

	return [...days]
		.sort((a, b) => a - b)
		.map((day) => ({
			day,
			fastest: densityAfter(day / fastest),
			slowest: densityAfter((day - delay) / slowestDrop),
		}));
}
