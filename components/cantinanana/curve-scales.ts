import type { WineColor } from "@prisma/client";
import type { Curve } from "@/lib/cantinanana/fermentation-chart";
import { TEMPERATURE_RANGE } from "@/lib/cantinanana/fermentation-reference";

interface Range {
	min: number;
	max: number;
}

/** Share of the chart's height for each measure when it shows both. */
const MUST_WEIGHT_SHARE = 0.64;
const TEMPERATURE_SHARE = 0.28;

function getRange(values: number[], margin: number): Range | null {
	if (values.length === 0) {
		return null;
	}
	const min = Math.min(...values);
	const max = Math.max(...values);
	const padding = (max - min || Math.abs(max) || 1) * margin;
	return { min: min - padding, max: max + padding };
}

/**
 * The values each axis shows. Must weight keeps the top of the chart and temperature the
 * bottom, so the two lines and their shaded ranges never cross. `shown` is the part of the
 * axis that has values: only that part gets numbers.
 */
export function getAxes({ points, band }: Curve, color: WineColor) {
	const mustWeight = getRange(
		[
			...points.flatMap((point) => point.mustWeight ?? []),
			...band.flatMap(({ fastest, slowest }) => [fastest, slowest]),
		],
		0.04,
	);
	const temperatures = points.flatMap((point) => point.temperatureC ?? []);
	const { min, max } = TEMPERATURE_RANGE[color];
	const temperature =
		temperatures.length > 0 ? getRange([...temperatures, min, max], 0.1) : null;
	const isShared = mustWeight !== null && temperature !== null;
	const stretch = (range: Range, share: number) =>
		isShared ? (range.max - range.min) / share : range.max - range.min;

	return {
		mustWeight: mustWeight && {
			shown: mustWeight,
			min: mustWeight.max - stretch(mustWeight, MUST_WEIGHT_SHARE),
			max: mustWeight.max,
		},
		temperature: temperature && {
			shown: temperature,
			min: temperature.min,
			max: temperature.min + stretch(temperature, TEMPERATURE_SHARE),
		},
	};
}
export type Axis = NonNullable<ReturnType<typeof getAxes>["mustWeight"]>;

/** Closer than this, in °C, two numbers on the axis would touch. */
const MIN_TICK_GAP = 3;

/** The limits of the normal temperature, then the hottest and the coldest if well outside. */
export function getTemperatureTicks(
	{ points }: Pick<Curve, "points">,
	color: WineColor,
) {
	const { min, max } = TEMPERATURE_RANGE[color];
	const temperatures = points.flatMap((point) => point.temperatureC ?? []);
	const hottest = Math.max(max, ...temperatures);
	const coldest = Math.min(min, ...temperatures);
	return [
		min,
		max,
		...(hottest - max >= MIN_TICK_GAP ? [hottest] : []),
		...(min - coldest >= MIN_TICK_GAP ? [coldest] : []),
	];
}
