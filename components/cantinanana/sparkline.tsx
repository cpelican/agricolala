import { type Curve, getCurve } from "@/lib/cantinanana/fermentation-chart";
import { curveColors } from "./curve-colors";

const WIDTH = 96;
const HEIGHT = 48;
/** Room for the dot of the last reading. */
const MARGIN = 4;

/** From a day and a must weight to a point of the drawing. */
function getProjection({ points, band, days }: Curve) {
	const values = [
		...points.flatMap(({ mustWeight }) => mustWeight ?? []),
		...band.flatMap(({ fastest, slowest }) => [fastest, slowest]),
	];
	const max = Math.max(...values);
	const height = max - Math.min(...values) || 1;
	return (day: number, value: number) => ({
		x: MARGIN + (day / days) * (WIDTH - 2 * MARGIN),
		y: MARGIN + ((max - value) / height) * (HEIGHT - 2 * MARGIN),
	});
}

const toPath = (points: { x: number; y: number }[]) =>
	points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** The must weight over its normal band. Decorative: the card says the same in words. */
export function Sparkline({ vat }: { vat: Parameters<typeof getCurve>[0] }) {
	const curve = getCurve(vat);
	const project = getProjection(curve);
	const line = curve.points.flatMap(({ day, mustWeight }) =>
		mustWeight === null ? [] : project(day, mustWeight),
	);
	const last = line.at(-1);
	if (!last) {
		return null;
	}
	const { line: color, fill } = curveColors.mustWeight;

	return (
		<svg
			aria-hidden="true"
			viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
			className="h-12 w-24 flex-none overflow-hidden"
		>
			<polygon
				points={toPath([
					...curve.band.map(({ day, slowest }) => project(day, slowest)),
					...curve.band
						.map(({ day, fastest }) => project(day, fastest))
						.reverse(),
				])}
				fill={fill}
			/>
			<polyline
				points={toPath(line)}
				fill="none"
				stroke={color}
				strokeWidth="2"
				strokeLinejoin="round"
			/>
			<circle cx={last.x} cy={last.y} r="3" fill={color} />
		</svg>
	);
}
