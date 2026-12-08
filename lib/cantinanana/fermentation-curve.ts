import {
	type Fermentation,
	type FermentationMode,
	type FermentationReading,
	WineColor,
} from "@prisma/client";
import {
	START_WINDOW_HOURS,
	TEMPERATURE_RANGE,
} from "./fermentation-reference";
import { mustWeightToDensity } from "./must-weight";

// What the readings say about a fermentation (see design-docs/fermentation.md, "Curve
// checks"). They compare the vat with itself: the normal band never sets a status.
// Thresholds without a source are proposals, to tune on real curves.

/** From the most to the least urgent. */
const STATUSES = [
	"FAR_TOO_HOT",
	"STUCK",
	"NOT_STARTED",
	"SLOWING",
	"TOO_HOT",
	"TOO_COLD",
	"LOW_PH",
	"FINISHED",
	"TOO_FEW_READINGS",
	"NORMAL",
] as const;
export type FermentationStatus = (typeof STATUSES)[number];

type CheckedReading = Pick<
	FermentationReading,
	"measuredAt" | "mustWeight" | "temperatureC" | "ph"
>;
export type CheckedVat = Pick<
	Fermentation,
	"color" | "mode" | "mustWeightUnit"
> & {
	/** Newest first, as the queries return them. */
	readings: CheckedReading[];
};

const HOUR_MS = 60 * 60 * 1000;

/** Readings closer than this are never compared: an hour apart, they always look alike. */
const MIN_HOURS_APART = 12;
/** Two readings less than this apart, in °Oechsle, are the same: a plateau (BNIC 2024). */
const PLATEAU_OECHSLE = 1;
/** Near the end every fermentation slows down, so "slowing" is only checked above this. */
const SLOWING_ABOVE_OECHSLE = 10;
/** Slowing: the daily drop is below this share of the best one so far (idea from AWRI). */
const SLOWING_SHARE = 1 / 3;
/** Reds can go a little above their range; yeasts struggle above 32 °C (AWRI 2013). */
const RED_TOO_HOT_C = 30;
const RED_FAR_TOO_HOT_C = 32;
/** The activity of the yeasts drops below this in whites (AWRI 2013). */
const WHITE_LOW_ACTIVITY_C = 15;
/** Some yeasts cannot ferment at this pH or below (AWRI 2013). */
const LOW_PH = 3;

/** Without floating-point noise, which could tip a value over a threshold. */
const round = (oechsle: number) => Number(oechsle.toFixed(3));

interface Point {
	hours: number;
	/** (density − 1) × 1000, whatever unit the vat is read in. */
	oechsle: number;
}

/** The must weights, oldest first: the first one is the baseline of the curve. */
function getPoints({ readings, mustWeightUnit }: CheckedVat): Point[] {
	// The exact reverse of the query, so readings at the same time stay in the order typed.
	return [...readings].reverse().flatMap(({ measuredAt, mustWeight }) => {
		if (mustWeight === null) {
			return [];
		}
		const density = mustWeightToDensity(mustWeight, mustWeightUnit);
		return {
			hours: measuredAt.getTime() / HOUR_MS,
			oechsle: round((density - 1) * 1000),
		};
	});
}

/** The change up to a reading, since the last one taken at least 12 hours before it. */
function getDrop(points: Point[], index: number) {
	const point = points.at(index);
	if (!point) {
		return null;
	}
	const previous = points
		.slice(0, index)
		.findLast(({ hours }) => point.hours - hours >= MIN_HOURS_APART);
	if (!previous) {
		return null;
	}
	const oechsle = round(previous.oechsle - point.oechsle);
	return { oechsle, perDay: (oechsle * 24) / (point.hours - previous.hours) };
}

function isSlowing(points: Point[], last: Point, dropPerDay: number) {
	const bestPerDay = Math.max(
		...points.map((_, index) => getDrop(points, index)?.perDay ?? 0),
	);
	return (
		last.oechsle > SLOWING_ABOVE_OECHSLE &&
		dropPerDay < bestPerDay * SLOWING_SHARE
	);
}

/** Not started: no drop since the first reading, once the window of the mode has passed. */
function checkStart(
	first: Point,
	last: Point,
	mode: FermentationMode,
): FermentationStatus {
	const isLate = last.hours - first.hours >= START_WINDOW_HOURS[mode];
	return isLate ? "NOT_STARTED" : "NORMAL";
}

/** How the must weight moves. One status, about the last reading, not about today. */
function checkMustWeight(vat: CheckedVat): FermentationStatus {
	const points = getPoints(vat);
	const lastDrop = getDrop(points, points.length - 1);
	if (!lastDrop) {
		return "TOO_FEW_READINGS";
	}

	const first = points[0];
	const last = points[points.length - 1];
	const hasSugar = last.oechsle > 0;
	if (hasSugar && round(first.oechsle - last.oechsle) < PLATEAU_OECHSLE) {
		return checkStart(first, last, vat.mode);
	}
	if (Math.abs(lastDrop.oechsle) < PLATEAU_OECHSLE) {
		return hasSugar ? "STUCK" : "FINISHED";
	}
	return isSlowing(points, last, lastDrop.perDay) ? "SLOWING" : "NORMAL";
}

/** The last value measured, even when later readings left that measure out. */
const getLast = (
	{ readings }: CheckedVat,
	measure: "temperatureC" | "ph",
): number | null =>
	readings.find((reading) => reading[measure] !== null)?.[measure] ?? null;

function checkTemperature(vat: CheckedVat): FermentationStatus | null {
	const temperature = getLast(vat, "temperatureC");
	if (temperature === null) {
		return null;
	}
	const { min, max } = TEMPERATURE_RANGE[vat.color];
	const isRed = vat.color === WineColor.RED;
	if (isRed && temperature > RED_FAR_TOO_HOT_C) {
		return "FAR_TOO_HOT";
	}
	if (temperature > (isRed ? RED_TOO_HOT_C : max)) {
		return "TOO_HOT";
	}
	return temperature < min ? "TOO_COLD" : null;
}

function checkPh(vat: CheckedVat): FermentationStatus | null {
	const ph = getLast(vat, "ph");
	return ph !== null && ph <= LOW_PH ? "LOW_PH" : null;
}

/**
 * Everything the readings say, the most urgent first, so that one problem never hides
 * another. "Normal" and "too few readings" only show alone. Once the fermentation is
 * probably finished, cold and a low pH no longer matter to the yeasts.
 */
export function getStatuses(vat: CheckedVat): FermentationStatus[] {
	const mustWeight = checkMustWeight(vat);
	const others = [checkTemperature(vat), checkPh(vat)].filter(
		(status) =>
			status !== null &&
			!(
				mustWeight === "FINISHED" &&
				(status === "TOO_COLD" || status === "LOW_PH")
			),
	);
	const isFiller = mustWeight === "NORMAL" || mustWeight === "TOO_FEW_READINGS";
	const found =
		others.length > 0 && isFiller ? others : [mustWeight, ...others];
	return STATUSES.filter((status) => found.includes(status));
}

/** Too few readings count too: nothing says yet that the vat is doing well. */
export const needsChecking = (statuses: FermentationStatus[]) =>
	statuses.some((status) => status !== "NORMAL" && status !== "FINISHED");

/** Sorts vats by their most urgent status. */
export const compareUrgency = (
	[first]: FermentationStatus[],
	[second]: FermentationStatus[],
) => STATUSES.indexOf(first) - STATUSES.indexOf(second);

/** A white inside its range but cool enough to slow the yeasts down: a note, not a status. */
export function hasLowActivity(vat: CheckedVat) {
	const temperature = getLast(vat, "temperatureC");
	return (
		vat.color === WineColor.WHITE &&
		temperature !== null &&
		temperature < WHITE_LOW_ACTIVITY_C &&
		checkMustWeight(vat) !== "FINISHED"
	);
}
