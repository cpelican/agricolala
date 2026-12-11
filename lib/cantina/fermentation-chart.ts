import type {
	Fermentation,
	FermentationAddition,
	FermentationAdditionKind,
	FermentationReading,
} from "@prisma/client";
import { DAYS_TO_DRY, getNormalBand } from "./fermentation-reference";
import { densityToMustWeight, mustWeightToDensity } from "./must-weight";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The noise of converting the band to density and back. */
const ROUNDING = 1e-6;

type DrawnAddition = Pick<FermentationAddition, "addedAt" | "kind">;
type DrawnVat = Pick<
	Fermentation,
	"color" | "mode" | "mustWeightUnit" | "filledAt"
> & {
	startObservedAt?: Date | null;
	/** Newest first, as the queries return them. */
	readings: Pick<
		FermentationReading,
		"measuredAt" | "mustWeight" | "temperatureC"
	>[];
	additions?: DrawnAddition[];
};

/** Days since the must went into the vat, with decimals. What came earlier is drawn at day 0. */
const toDay = (filledAt: Date, date: Date) =>
	Math.max(0, (date.getTime() - filledAt.getTime()) / DAY_MS);

/** The additions as numbered markers, oldest first, one for each day with additions. */
function getAdditionMarkers(additions: DrawnAddition[], filledAt: Date) {
	const byDay = new Map<
		number,
		{ position: number; kinds: FermentationAdditionKind[] }
	>();
	for (const { addedAt, kind } of [...additions].reverse()) {
		const position = toDay(filledAt, addedAt);
		const day = Math.floor(position);
		const marker = byDay.get(day) ?? { position, kinds: [] };
		if (!marker.kinds.includes(kind)) {
			marker.kinds.push(kind);
		}
		byDay.set(day, marker);
	}
	return [...byDay].map(([day, marker], index) => ({
		number: index + 1,
		day,
		...marker,
	}));
}

/**
 * What the curve shows, oldest first and in the vat's unit: the readings, and the normal
 * band from the earliest must weight, starting at day 0 even when it was read later.
 */
export function getCurve({
	readings,
	filledAt,
	startObservedAt,
	mustWeightUnit: unit,
	additions = [],
	...vat
}: DrawnVat) {
	const points = [...readings]
		.reverse()
		.filter(
			({ mustWeight, temperatureC }) =>
				mustWeight !== null || temperatureC !== null,
		)
		.map(({ measuredAt, mustWeight, temperatureC }) => ({
			day: toDay(filledAt, measuredAt),
			measuredAt,
			mustWeight,
			temperatureC,
		}));
	const baseline = points.find(({ mustWeight }) => mustWeight !== null);
	const band =
		baseline?.mustWeight == null
			? []
			: getNormalBand(vat, mustWeightToDensity(baseline.mustWeight, unit)).map(
					({ day, fastest, slowest }) => ({
						day,
						fastest: densityToMustWeight(fastest, unit),
						slowest: densityToMustWeight(slowest, unit),
					}),
				);

	const markers = getAdditionMarkers(additions, filledAt);
	const start = startObservedAt ? toDay(filledAt, startObservedAt) : null;
	const drawnDays = [
		...points.map(({ day }) => day),
		...markers.map(({ position }) => position),
		...(start === null ? [] : [start]),
	];

	return {
		points,
		band,
		markers,
		/** The day the grower saw the fermentation start, with decimals. */
		start,
		// Long enough for a fast fermentation, then a little ahead of what is drawn.
		days: Math.max(
			DAYS_TO_DRY[vat.color].fastest,
			Math.ceil(Math.max(0, ...drawnDays)) + 1,
		),
	};
}
export type Curve = ReturnType<typeof getCurve>;
export type BandPoint = Curve["band"][number];
export type AdditionMarker = Curve["markers"][number];

/** The band on a given day; after its end, its last point. */
function getBandOn(band: BandPoint[], day: number) {
	const next = band.findIndex((point) => point.day >= day);
	if (next <= 0) {
		return next === 0 ? band[0] : band.at(-1);
	}
	const from = band[next - 1];
	const to = band[next];
	const share = (day - from.day) / (to.day - from.day);
	return {
		fastest: from.fastest + (to.fastest - from.fastest) * share,
		slowest: from.slowest + (to.slowest - from.slowest) * share,
	};
}

/** Where the last must weight is, in words for those who cannot see the band. Null with only the first one. */
export function getBandPosition({
	points,
	band,
}: Pick<Curve, "points" | "band">) {
	const weighed = points.filter(({ mustWeight }) => mustWeight !== null);
	const last = weighed.at(-1);
	const normal = last && getBandOn(band, last.day);
	if (weighed.length < 2 || last?.mustWeight == null || !normal) {
		return null;
	}
	// The band stops at a dry wine, but a hydrometer can go a little lower: that is not "faster".
	const mustWeight = Math.max(
		last.mustWeight,
		band.at(-1)?.slowest ?? last.mustWeight,
	);
	if (mustWeight > normal.slowest + ROUNDING) {
		return "ABOVE";
	}
	return mustWeight < normal.fastest - ROUNDING ? "BELOW" : "INSIDE";
}
