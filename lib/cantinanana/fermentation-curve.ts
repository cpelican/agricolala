import {
	type Fermentation,
	type FermentationReading,
	MustWeightUnit,
	WineColor,
} from "@prisma/client";
import {
	DRY_DENSITY,
	START_WINDOW_HOURS,
	TEMPERATURE_RANGE,
} from "./fermentation-reference";
import { densityToMustWeight, mustWeightToDensity } from "./must-weight";

// How a fermentation is going (see design-docs/fermentation.md, "Curve checks"). The checks
// compare the vat with itself: the normal band never sets a status. They are about the last
// reading, except the wait for the start, which also depends on the time now.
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
	"WAITING",
	"FERMENTING",
	"NORMAL",
] as const;
export type FermentationStatus = (typeof STATUSES)[number];

type CheckedReading = Pick<
	FermentationReading,
	"measuredAt" | "mustWeight" | "temperatureC" | "ph"
>;
export type CheckedVat = Pick<
	Fermentation,
	"color" | "mode" | "mustWeightUnit" | "filledAt" | "startObservedAt"
> & {
	/** Newest first, as the queries return them. */
	readings: CheckedReading[];
};

const HOUR_MS = 60 * 60 * 1000;

/** Readings closer than this are never compared: an hour apart, they always look alike. */
const MIN_HOURS_APART = 12;
/** A drop smaller than this, in °Oechsle, or a rise, is a plateau (from BNIC 2024). */
const PLATEAU_OECHSLE = 1;
/** A smaller drop can be one step of the hydrometer, not yet a real start (proposal). */
const STARTED_OECHSLE = 3;
/**
 * How long a plateau with sugar left lasts before the vat counts as stopped. Cool whites
 * can pause for days and still finish dry, so they get the four days without change that
 * Parpinello et al. (2020) wait for before calling a fermentation over.
 */
const STUCK_HOURS: Record<WineColor, number> = {
	WHITE: 96,
	ROSE: MIN_HOURS_APART,
	RED: MIN_HOURS_APART,
};
/**
 * How long after a recorded start the must weight has to drop, before a plateau counts as
 * stopped. Two days (proposal), or the four a white can pause for.
 */
const FIRST_DROP_HOURS: Record<WineColor, number> = {
	WHITE: STUCK_HOURS.WHITE,
	ROSE: 48,
	RED: 48,
};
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
	measuredAt: Date;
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
			measuredAt,
			hours: measuredAt.getTime() / HOUR_MS,
			oechsle: round((density - 1) * 1000),
		};
	});
}

/**
 * The change up to a reading, since the last one taken at least `minHours` before it.
 * Index −1 is the last reading.
 */
function getDrop(points: Point[], index: number, minHours = MIN_HOURS_APART) {
	const point = points.at(index);
	if (!point) {
		return null;
	}
	const previous = points
		.slice(0, index)
		.findLast(({ hours }) => point.hours - hours >= minHours);
	if (!previous) {
		return null;
	}
	const oechsle = round(previous.oechsle - point.oechsle);
	return { oechsle, perDay: (oechsle * 24) / (point.hours - previous.hours) };
}

/** No real drop between the last reading and the one at least `minHours` before it. */
function hasPlateau(points: Point[], minHours: number) {
	const drop = getDrop(points, -1, minHours);
	return drop !== null && drop.oechsle < PLATEAU_OECHSLE;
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

/** Taken before the time the mode can need to start has passed. */
const isInStartWindow = ({ hours }: Point, { filledAt, mode }: CheckedVat) =>
	hours - filledAt.getTime() / HOUR_MS < START_WINDOW_HOURS[mode];

/** How far a reading is below the highest one up to it. */
const getDropFromHighest = (points: Point[], index: number) =>
	round(
		Math.max(...points.slice(0, index + 1).map(({ oechsle }) => oechsle)) -
			points[index].oechsle,
	);

/**
 * The readings alone show that it has started. One of them is enough, so a small rise later
 * does not take the start back: no sugar left, or clearly below the first must weight. Must
 * can also get sweeter after the first reading: past the start window, a must weight that is
 * still dropping counts from the highest one. One that only settles back has not started.
 */
const hasDropped = (points: Point[], vat: CheckedVat) =>
	points.some((point, index) => {
		if (
			point.oechsle <= 0 ||
			round(points[0].oechsle - point.oechsle) >= STARTED_OECHSLE
		) {
			return true;
		}
		const drop = getDrop(points, index);
		return (
			!isInStartWindow(point, vat) &&
			getDropFromHighest(points, index) >= STARTED_OECHSLE &&
			drop !== null &&
			drop.oechsle >= PLATEAU_OECHSLE
		);
	});

/** No start recorded and no clear drop: normal until the mode's window has passed. */
function checkWait(
	{ filledAt, mode }: CheckedVat,
	now: Date,
): FermentationStatus {
	const hoursInVat = (now.getTime() - filledAt.getTime()) / HOUR_MS;
	return hoursInVat < START_WINDOW_HOURS[mode] ? "WAITING" : "NOT_STARTED";
}

/** A start recorded by the grower that no clear drop confirms yet. */
function checkRecordedStart(
	points: Point[],
	color: WineColor,
	startObservedAt: Date,
	now: Date,
): FermentationStatus {
	const hasHadTimeToDrop = (hours: number) =>
		hours - startObservedAt.getTime() / HOUR_MS >= FIRST_DROP_HOURS[color];
	const last = points.at(-1);
	if (last && hasHadTimeToDrop(last.hours) && getDrop(points, -1)) {
		return hasPlateau(points, STUCK_HOURS[color]) ? "STUCK" : "FERMENTING";
	}
	return hasHadTimeToDrop(now.getTime() / HOUR_MS)
		? "TOO_FEW_READINGS"
		: "FERMENTING";
}

/** How the must weight moves once it has clearly dropped. */
function checkDrop(points: Point[], vat: CheckedVat): FermentationStatus {
	const { color } = vat;
	const last = points[points.length - 1];
	const hasSugar = last.oechsle > 0;
	// Back near the highest must weight this early: one step of the hydrometer, not a stop.
	if (
		hasSugar &&
		isInStartWindow(last, vat) &&
		getDropFromHighest(points, points.length - 1) < STARTED_OECHSLE
	) {
		return "FERMENTING";
	}
	const lastDrop = getDrop(points, -1);
	if (!lastDrop) {
		return hasSugar ? "FERMENTING" : "TOO_FEW_READINGS";
	}
	if (hasPlateau(points, hasSugar ? STUCK_HOURS[color] : MIN_HOURS_APART)) {
		return hasSugar ? "STUCK" : "FINISHED";
	}
	return isSlowing(points, last, lastDrop.perDay) ? "SLOWING" : "NORMAL";
}

function checkMustWeight(vat: CheckedVat, now: Date): FermentationStatus {
	const points = getPoints(vat);
	if (hasDropped(points, vat)) {
		return checkDrop(points, vat);
	}
	return vat.startObservedAt
		? checkRecordedStart(points, vat.color, vat.startObservedAt, now)
		: checkWait(vat, now);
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
 * Everything there is to say about a vat, the most urgent first, so that one problem never
 * hides another. "Normal" and "too few readings" only show alone. Once the fermentation is
 * probably finished, cold and a low pH no longer matter to the yeasts.
 */
export function getStatuses(vat: CheckedVat, now: Date): FermentationStatus[] {
	const mustWeight = checkMustWeight(vat, now);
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

const CALM_STATUSES: FermentationStatus[] = [
	"FINISHED",
	"WAITING",
	"FERMENTING",
	"NORMAL",
];

/** Too few readings count too: nothing says yet that the vat is doing well. */
export const needsChecking = (statuses: FermentationStatus[]) =>
	statuses.some((status) => !CALM_STATUSES.includes(status));

/** The grower can still record the start of the fermentation with one tap. */
export const isWaitingToStart = (statuses: FermentationStatus[]) =>
	statuses.includes("WAITING") || statuses.includes("NOT_STARTED");

/** Sorts vats by their most urgent status. */
export const compareUrgency = (
	[first]: FermentationStatus[],
	[second]: FermentationStatus[],
) => STATUSES.indexOf(first) - STATUSES.indexOf(second);

/** A white inside its range but cool enough to slow the yeasts down: a note, not a status. */
export function hasLowActivity(vat: CheckedVat, now: Date) {
	const temperature = getLast(vat, "temperatureC");
	return (
		vat.color === WineColor.WHITE &&
		temperature !== null &&
		temperature >= TEMPERATURE_RANGE.WHITE.min &&
		temperature < WHITE_LOW_ACTIVITY_C &&
		checkMustWeight(vat, now) !== "FINISHED"
	);
}

/**
 * How far the fermentation is, from the first must weight to the last: the share of the
 * drop to a dry wine, and the sugar gone in g/L. Null without sugar to start from.
 */
export function getProgress(vat: CheckedVat) {
	const points = getPoints(vat);
	const first = points.at(0);
	const last = points.at(-1);
	if (!first || !last || first.oechsle <= 0) {
		return null;
	}
	const dryOechsle = (DRY_DENSITY - 1) * 1000;
	const share = Math.min(
		Math.max((first.oechsle - last.oechsle) / (first.oechsle - dryOechsle), 0),
		1,
	);
	// 1 °Babo is about 10 g of sugar per kg of must (Pisciotta 2018).
	const density = 1 + first.oechsle / 1000;
	const startingSugarGL =
		densityToMustWeight(density, MustWeightUnit.BABO) * 10 * density;
	return { share: round(share), sugarGL: round(share * startingSugarGL) };
}

/** Since when the must weight has been where it is now: a later sugar test is still right. */
export function getPlateauStart(vat: CheckedVat) {
	const points = getPoints(vat);
	const last = points.at(-1);
	if (!last) {
		return null;
	}
	const lastAbove = points.findLastIndex(
		({ oechsle }) => round(oechsle - last.oechsle) >= PLATEAU_OECHSLE,
	);
	return points[lastAbove + 1].measuredAt;
}

/** The first reading with almost no sugar left: a density of 1.000 or less. */
export const getLittleSugarAt = (vat: CheckedVat) =>
	getPoints(vat).find(({ oechsle }) => oechsle <= 0)?.measuredAt ?? null;
