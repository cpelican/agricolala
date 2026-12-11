"use client";

import {
	CategoryScale,
	Chart as ChartJS,
	Legend,
	LinearScale,
	LineElement,
	PointElement,
	Title,
	Tooltip,
} from "chart.js";
import { Line } from "react-chartjs-2";
import type { ChartData, ChartOptions, Plugin } from "chart.js";
import { Skeleton } from "./skeleton";
import { useId } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { inter } from "@/lib/fonts";

ChartJS.register(
	CategoryScale,
	LinearScale,
	PointElement,
	LineElement,
	Title,
	Tooltip,
	Legend,
);

// Same type and greys as the rest of the app: Inter, neutral-600 text, neutral-200 lines.
ChartJS.defaults.font.family = inter.style.fontFamily;
ChartJS.defaults.color = "hsl(0 0% 32%)";
ChartJS.defaults.borderColor = "hsl(0 0% 90%)";

/** Fixed chart area height — keep in sync with skeletons to avoid CLS. */
const CHART_HEIGHT_PX = 400;

interface ChartWrapperProps {
	data: ChartData<"line">;
	options: ChartOptions<"line">;
	/** Read once: give the chart a new `key` when they change. */
	plugins?: Plugin<"line">[];
	emptyMessage?: string;
	ariaLabel: string;
}

function getChartSummary(data: ChartData<"line">) {
	return {
		labels: data.labels?.map((label) => String(label)) ?? [],
		datasets: data.datasets.map((dataset) => ({
			label: String(dataset.label ?? ""),
			data: dataset.data.map((value) =>
				value === null || typeof value === "number" ? value : Number(value),
			),
		})),
	};
}

export function ChartSkeleton() {
	const { common } = useTranslations().translations;
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label={common.loading}
			className="w-full space-y-4"
			style={{ height: CHART_HEIGHT_PX, minHeight: CHART_HEIGHT_PX }}
		>
			<Skeleton className="h-6 w-48 mx-auto" />
			<Skeleton className="h-[332px] w-full" />
		</div>
	);
}

export function ChartWrapper({
	data,
	options,
	plugins,
	emptyMessage,
	ariaLabel,
}: ChartWrapperProps) {
	const captionId = useId();
	const hasData = data.datasets.some(
		(dataset) =>
			Array.isArray(dataset.data) &&
			dataset.data.some((value) => value !== 0 && value !== null),
	);

	if (!hasData && emptyMessage) {
		return (
			<div
				className="flex items-center justify-center text-center text-muted-foreground"
				style={{ height: CHART_HEIGHT_PX, minHeight: CHART_HEIGHT_PX }}
			>
				{emptyMessage}
			</div>
		);
	}

	return (
		<figure
			aria-labelledby={captionId}
			className="w-full"
			style={{ height: CHART_HEIGHT_PX, minHeight: CHART_HEIGHT_PX }}
			data-chart-summary={JSON.stringify(getChartSummary(data))}
		>
			<figcaption id={captionId} className="sr-only">
				{ariaLabel}
			</figcaption>
			<div className="h-full w-full">
				{/* Chart.js draws on a canvas it marks as an image: name it with the caption. */}
				<Line
					aria-labelledby={captionId}
					data={data}
					plugins={plugins}
					options={{
						...options,
						maintainAspectRatio: false,
					}}
				/>
			</div>
		</figure>
	);
}
