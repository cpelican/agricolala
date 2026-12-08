"use client";

import type { Fermentation } from "@prisma/client";
import type { ChartData, ChartOptions } from "chart.js";
import dynamic from "next/dynamic";
import { ChartSkeleton } from "@/components/ui/chart-wrapper";
import { useTranslations } from "@/contexts/translations-context";
import type { Curve } from "@/lib/cantinanana/fermentation-chart";
import { TEMPERATURE_RANGE } from "@/lib/cantinanana/fermentation-reference";
import { formatMustWeight, formatNumber } from "@/lib/cantinanana/format";
import { curveColors } from "./curve-colors";
import {
	createAdditionsPlugin,
	createRangesPlugin,
	createStartPlugin,
	MARKERS_HEIGHT,
} from "./curve-plugins";
import { type Axis, getAxes, getTemperatureTicks } from "./curve-scales";
import { useLocalDateFormat } from "./local-date";

const ChartWrapper = dynamic(
	() =>
		import("@/components/ui/chart-wrapper").then((mod) => ({
			default: mod.ChartWrapper,
		})),
	{ ssr: false, loading: () => <ChartSkeleton /> },
);

/** Lets the points at the edges, such as day 0, show whole. */
const POINT_OVERFLOW = 6;

const getScale = (
	axis: Axis | null,
	position: "left" | "right",
	format: (value: number) => string,
) => ({
	display: axis !== null,
	position,
	min: axis?.min,
	max: axis?.max,
	// One set of horizontal lines is enough to read the chart.
	grid: { drawOnChartArea: position === "left" },
	ticks: {
		includeBounds: false,
		// No number, and no line, in the part of the axis that belongs to the other measure.
		callback: (value: string | number) =>
			axis && Number(value) >= axis.shown.min && Number(value) <= axis.shown.max
				? format(Number(value))
				: null,
	},
});

/** Must weight on the left and temperature on the right, by day since the must went into the vat. */
export function CurveChart({
	vat: { color, mustWeightUnit },
	curve,
}: {
	vat: Pick<Fermentation, "color" | "mustWeightUnit">;
	curve: Curve;
}) {
	const { translations, locale } = useTranslations();
	const { curve: texts, measures } = translations.cantinanana;
	const { formatDateTime } = useLocalDateFormat();
	const { points, band, markers, start, days } = curve;
	const axes = getAxes(curve, color);
	const temperatureTicks = getTemperatureTicks(curve, color);

	const formatWeight = (value: number) =>
		formatMustWeight(value, mustWeightUnit, locale);
	const formatTemperature = (value: number) =>
		`${formatNumber(value, locale)} °C`;

	const data: ChartData<"line"> = {
		labels: points.map(({ day }) => day),
		datasets: [
			{
				label: measures.mustWeight,
				data: points.map(({ mustWeight }) => mustWeight),
				yAxisID: "mustWeight",
				borderColor: curveColors.mustWeight.line,
				backgroundColor: curveColors.mustWeight.line,
				borderWidth: 2,
				clip: POINT_OVERFLOW,
				pointRadius: 4,
				spanGaps: true,
			},
			{
				label: measures.temperature,
				data: points.map(({ temperatureC }) => temperatureC),
				yAxisID: "temperature",
				borderColor: curveColors.temperature.line,
				backgroundColor: curveColors.temperature.line,
				borderWidth: 2,
				clip: POINT_OVERFLOW,
				borderDash: [5, 4],
				pointStyle: "triangle",
				pointRadius: 5,
				spanGaps: true,
			},
		],
	};

	const options: ChartOptions<"line"> = {
		animation: false,
		layout: { padding: { top: markers.length > 0 ? MARKERS_HEIGHT : 0 } },
		interaction: { mode: "index", intersect: false },
		plugins: {
			legend: { display: false },
			tooltip: {
				usePointStyle: true,
				callbacks: {
					title: ([item]) =>
						item ? formatDateTime(points[item.dataIndex].measuredAt) : "",
					label: ({ dataset, parsed }) =>
						`${dataset.label}: ${(dataset.yAxisID === "mustWeight" ? formatWeight : formatTemperature)(parsed.y ?? 0)}`,
				},
			},
		},
		scales: {
			x: {
				type: "linear",
				min: 0,
				max: days,
				title: { display: true, text: texts.days },
				grid: { display: false },
				ticks: { includeBounds: false, precision: 0, maxRotation: 0 },
			},
			mustWeight: getScale(axes.mustWeight, "left", formatWeight),
			temperature: {
				...getScale(axes.temperature, "right", formatTemperature),
				afterBuildTicks: (scale) => {
					scale.ticks = temperatureTicks.map((value) => ({ value }));
				},
			},
		},
	};

	return (
		<ChartWrapper
			key={JSON.stringify(curve)}
			data={data}
			options={options}
			plugins={[
				createRangesPlugin(band, axes.temperature && TEMPERATURE_RANGE[color]),
				createStartPlugin(start),
				createAdditionsPlugin(markers),
			]}
			ariaLabel={texts.chartLabel}
		/>
	);
}
