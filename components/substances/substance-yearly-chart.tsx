"use client";

import dynamic from "next/dynamic";
import { useSubstances } from "@/contexts/cached-data-context";
import { useTranslations } from "@/contexts/translations-context";
import { GRAMS_PER_KILOGRAM } from "@/lib/constants";
import { type getAllYearsSubstanceAggregations } from "@/lib/data-fetcher";
import type { ChartData, ChartOptions } from "chart.js";
import { ChartSkeleton } from "@/components/ui/chart-wrapper";
import { SUBSTANCE_FALLBACK_COLOR } from "@/lib/substance-colors";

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

interface SubstanceYearlyChartProps {
	allYearsData: Awaited<ReturnType<typeof getAllYearsSubstanceAggregations>>;
}

export function SubstanceYearlyChart({
	allYearsData,
}: SubstanceYearlyChartProps) {
	const { t, getSubstanceTranslation } = useTranslations();
	const substances = useSubstances();
	const colors = substances.reduce<Record<string, string>>((acc, substance) => {
		acc[substance.name] = substance.color;
		return acc;
	}, {});

	// Get all years sorted
	const years = Object.keys(allYearsData)
		.map(Number)
		.sort((a, b) => a - b);

	// Get all unique substance names across all years
	const substanceNames = new Set<string>();
	for (const yearData of Object.values(allYearsData)) {
		for (const substanceName of Object.keys(yearData)) {
			substanceNames.add(substanceName);
		}
	}

	// Build datasets for each substance, filtering out those with less than 2 data points
	const datasets = Array.from(substanceNames)
		.map((substanceName) => {
			const data = years.map((year) => {
				const yearData = allYearsData[year];
				const substanceData = yearData?.[substanceName];
				return substanceData
					? substanceData.totalUsedOfPureActiveSubstancePerHaGrams /
							GRAMS_PER_KILOGRAM
					: 0;
			});

			// Count non-zero data points
			const nonZeroDataPoints = data.filter((value) => value > 0).length;

			// Only include substances with at least 2 data points
			if (nonZeroDataPoints < 2) {
				return null;
			}

			return {
				label: getSubstanceTranslation(substanceName),
				data,
				borderColor: colors[substanceName] ?? SUBSTANCE_FALLBACK_COLOR,
				backgroundColor: colors[substanceName] ?? SUBSTANCE_FALLBACK_COLOR,
				tension: 0.1,
			};
		})
		.filter(
			(dataset): dataset is NonNullable<typeof dataset> => dataset !== null,
		);

	const chartData: ChartData<"line"> = {
		labels: years.map((year) => year.toString()),
		datasets,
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
				text: t("substances.yearlyUsageTitle"),
			},
		},
		scales: {
			y: {
				beginAtZero: true,
				title: {
					display: true,
					text: t("substances.kgPerHa"),
				},
			},
			x: {
				title: {
					display: true,
					text: t("substances.year"),
				},
			},
		},
	};

	return (
		<ChartWrapper
			data={chartData}
			options={options}
			ariaLabel={t("substances.yearlyUsageTitle")}
			emptyMessage={t("substances.noTreatmentData")}
		/>
	);
}
