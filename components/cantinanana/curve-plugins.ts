import type { Chart, Plugin } from "chart.js";
import type {
	AdditionMarker,
	BandPoint,
} from "@/lib/cantinanana/fermentation-chart";
import { curveColors } from "./curve-colors";

// What Chart.js does not draw by itself: the normal ranges behind the readings and the
// numbered additions above them.

const MARKER_RADIUS = 9;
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

function drawMarker(
	{ ctx, chartArea }: Chart<"line">,
	label: string,
	x: number,
	row: number,
) {
	const y = chartArea.top - MARKER_RADIUS - 1 - row * MARKER_ROW_HEIGHT;
	ctx.save();
	ctx.strokeStyle = curveColors.addition;
	ctx.setLineDash([2, 3]);
	ctx.beginPath();
	ctx.moveTo(x, y);
	ctx.lineTo(x, chartArea.bottom);
	ctx.stroke();
	ctx.fillStyle = curveColors.addition;
	ctx.beginPath();
	ctx.arc(x, y, MARKER_RADIUS, 0, 2 * Math.PI);
	ctx.fill();
	ctx.fillStyle = "white";
	ctx.font = "600 11px sans-serif";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(label, x, y + 0.5);
	ctx.restore();
}

export function createAdditionsPlugin(
	markers: AdditionMarker[],
): Plugin<"line"> {
	return {
		id: "additions",
		beforeDatasetsDraw(chart) {
			let previous = { x: Number.NEGATIVE_INFINITY, row: 0 };
			for (const { number, position } of markers) {
				const x = chart.scales.x.getPixelForValue(position);
				const isTooClose = x - previous.x < 2 * MARKER_RADIUS;
				const row = isTooClose && previous.row === 0 ? 1 : 0;
				drawMarker(chart, String(number), x, row);
				previous = { x, row };
			}
		},
	};
}
