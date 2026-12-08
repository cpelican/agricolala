"use client";

import dynamic from "next/dynamic";
import { useSubstances } from "@/contexts/cached-data-context";
import type { SubstanceData } from "../types";
import { useTranslations } from "@/contexts/translations-context";
import { GRAMS_PER_KILOGRAM } from "@/lib/constants";
import type { ChartData, ChartOptions } from "chart.js";
import { ChartSkeleton } from "@/components/ui/chart-wrapper";

const ChartWrapper = dynamic(
	() =>
		import("@/components/ui/chart-wrapper").then((mod) => ({
			default: mod.ChartWrapper,
		})),
	{
		ssr: false,
		loading: () => <ChartSkeleton />,
	},
);

interface SubstanceChartProps {
	data: SubstanceData[];
}

const months = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

export function SubstanceChart({ data }: SubstanceChartProps) {
	const { t, getSubstanceTranslation } = useTranslations();
	const substances = useSubstances();
	const colors = substances.reduce<Record<string, string>>((acc, substance) => {
		acc[substance.name] = substance.color;
		return acc;
	}, {});

	// Months after the current one have no data yet: null stops the line there
	// instead of drawing a misleading 0.
	const currentMonth = new Date().getMonth();

	const chartData: ChartData<"line"> = {
		labels: months,
		datasets: data.map((substance) => ({
			label: getSubstanceTranslation(substance.name),
			data: substance.monthlyData.map((grams, monthIndex) =>
				monthIndex > currentMonth ? null : grams / GRAMS_PER_KILOGRAM,
			),
			borderColor: colors[substance.name],
			backgroundColor: colors[substance.name],
			tension: 0.1,
		})),
	};

	const options: ChartOptions<"line"> = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: {
				position: "top" as const,
			},
			title: {
				display: true,
				text: t("substances.monthlyPureActiveSubstanceKg"),
			},
		},
		scales: {
			y: {
				beginAtZero: true,
			},
		},
	};

	return (
		<ChartWrapper
			data={chartData}
			options={options}
			ariaLabel={t("substances.monthlyPureActiveSubstanceKg")}
			emptyMessage={t("substances.noTreatmentData")}
		/>
	);
}
