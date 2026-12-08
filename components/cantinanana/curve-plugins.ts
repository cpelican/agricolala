import type { Chart, Plugin } from "chart.js";
import type {
	AdditionMarker,
	BandPoint,
} from "@/lib/cantinanana/fermentation-chart";
import { curveColors } from "./curve-colors";

// What Chart.js does not draw by itself: the normal ranges and the start of the fermentation
// behind the readings, and the numbered additions above them.

const MARKER_RADIUS = 9;
const MARKER_SPACING = 2 * MARKER_RADIUS + 1;
const MARKER_ROW_HEIGHT = 2 * MARKER_RADIUS + 2;
/** Room above the chart for two rows of markers: the second one is for those too close. */
export const MARKERS_HEIGHT = 2 * MARKER_ROW_HEIGHT;

/** Fills a closed shape, cut at the edges of the chart. */
function fillShape(
	{ ctx, chartArea }: Chart<"line">,
	corners: [number, number][],
	{ fill, edge }: { fill: string; edge: string },
) {
	const { left, top, width, height } = chartArea;
	ctx.save();
	ctx.beginPath();
	ctx.rect(left, top, width, height);
	ctx.clip();
	ctx.beginPath();
	for (const [x, y] of corners) {
		ctx.lineTo(x, y);
	}
	ctx.closePath();
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.strokeStyle = edge;
	ctx.stroke();
	ctx.restore();
}

export function createRangesPlugin(
	band: BandPoint[],
	temperatures: { min: number; max: number } | null,
): Plugin<"line"> {
	return {
		id: "normalRanges",
		beforeDatasetsDraw(chart) {
			const { x, mustWeight, temperature } = chart.scales;
			const toCorner =
				(curve: "fastest" | "slowest") =>
				(point: BandPoint): [number, number] => [
					x.getPixelForValue(point.day),
					mustWeight.getPixelForValue(point[curve]),
				];
			if (band.length > 0) {
				fillShape(
					chart,
					[
						...band.map(toCorner("slowest")),
						...band.map(toCorner("fastest")).reverse(),
					],
					curveColors.mustWeight,
				);
			}
			if (temperatures) {
				const { left, right } = chart.chartArea;
				const top = temperature.getPixelForValue(temperatures.max);
				const bottom = temperature.getPixelForValue(temperatures.min);
				// One pixel wider on each side, so that only the limits have an edge.
				fillShape(
					chart,
					[
						[left - 1, top],
						[right + 1, top],
						[right + 1, bottom],
						[left - 1, bottom],
					],
					curveColors.temperature,
				);
			}
		},
	};
}

const START_DIAMOND_RADIUS = 6;

/** A line on the day the fermentation started, with a diamond on the axis of the days. */
export function createStartPlugin(start: number | null): Plugin<"line"> {
	return {
		id: "start",
		beforeDatasetsDraw({ ctx, chartArea: { top, bottom }, scales }) {
			if (start === null) {
				return;
			}
			const x = scales.x.getPixelForValue(start);
			ctx.save();
			ctx.strokeStyle = curveColors.start;
			ctx.fillStyle = curveColors.start;
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(x, top);
			ctx.lineTo(x, bottom);
			ctx.stroke();
			ctx.beginPath();
			ctx.moveTo(x, bottom - START_DIAMOND_RADIUS);
			ctx.lineTo(x + START_DIAMOND_RADIUS, bottom);
			ctx.lineTo(x, bottom + START_DIAMOND_RADIUS);
			ctx.lineTo(x - START_DIAMOND_RADIUS, bottom);
			ctx.fill();
			ctx.restore();
		},
	};
}

/**
 * Where the circles go, from left to right: above their line in the first row with room,
 * otherwise moved right in the row with the most room.
 */
export function placeMarkers(positions: number[]) {
	const nextFree = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
	return positions.map((x) => {
		const free = nextFree.findIndex((next) => next <= x);
		const row = free === -1 ? nextFree.indexOf(Math.min(...nextFree)) : free;
		const center = Math.max(x, nextFree[row]);
		nextFree[row] = center + MARKER_SPACING;
		return { center, row };
	});
}

const getMarkerY = ({ chartArea }: Chart<"line">, row: number) =>
	chartArea.top - MARKER_RADIUS - 1 - row * MARKER_ROW_HEIGHT;

type MarkerPlace = ReturnType<typeof placeMarkers>[number];

function drawMarkerLine(
	chart: Chart<"line">,
	x: number,
	{ center, row }: MarkerPlace,
) {
	const { ctx, chartArea } = chart;
	ctx.save();
	ctx.strokeStyle = curveColors.addition;
	ctx.setLineDash([2, 3]);
	ctx.beginPath();
	ctx.moveTo(center, getMarkerY(chart, row));
	ctx.lineTo(x, chartArea.top);
	ctx.lineTo(x, chartArea.bottom);
	ctx.stroke();
	ctx.restore();
}

function drawMarkerCircle(
	chart: Chart<"line">,
	label: string,
	{ center, row }: MarkerPlace,
) {
	const { ctx } = chart;
	const y = getMarkerY(chart, row);
	ctx.save();
	ctx.fillStyle = curveColors.addition;
	ctx.beginPath();
	ctx.arc(center, y, MARKER_RADIUS, 0, 2 * Math.PI);
	ctx.fill();
	ctx.fillStyle = "white";
	ctx.font = "600 11px sans-serif";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(label, center, y + 0.5);
	ctx.restore();
}

export function createAdditionsPlugin(
	markers: AdditionMarker[],
): Plugin<"line"> {
	return {
		id: "additions",
		beforeDatasetsDraw(chart) {
			const positions = markers.map(({ position }) =>
				chart.scales.x.getPixelForValue(position),
			);
			const places = placeMarkers(positions);
			// Every line first, so that none crosses a number.
			for (const [index, place] of places.entries()) {
				drawMarkerLine(chart, positions[index], place);
			}
			for (const [index, place] of places.entries()) {
				drawMarkerCircle(chart, String(markers[index].number), place);
			}
		},
	};
}
