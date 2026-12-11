"use client";

import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FOCUS_AREA, useKeepFocusInArea } from "@/lib/focus-area";
import { Card } from "@/components/ui/card";
import { SECTION_TEXT } from "@/components/ui/typography";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationDetail } from "@/lib/cantina/data-fetcher";
import { formatMustWeight, formatNumber } from "@/lib/cantina/format";
import { useLocalDateFormat } from "./local-date";
import { ReadingDialog } from "./reading-dialog";
import type { VatReading } from "./reading-form";

const NUMBER_CELL = "py-1 pl-2 text-right tabular-nums";

/** The readings as a sheet, newest first, and the button that adds one. */
export function ReadingsSection({
	vat,
}: {
	vat: Pick<
		FermentationDetail,
		"id" | "mustWeightUnit" | "filledAt" | "readings"
	>;
}) {
	const { readings: texts } = useTranslations().translations.cantina;
	// "new", the reading being edited, or null when the dialog is closed.
	const [opened, setOpened] = useState<VatReading | "new" | null>(null);

	return (
		<Card {...FOCUS_AREA} className="flex flex-col gap-2 p-4">
			<h2 className="m-0 text-lg leading-6 font-semibold">{texts.title}</h2>
			{vat.readings.length === 0 ? (
				<p className={SECTION_TEXT}>{texts.empty}</p>
			) : (
				<ReadingsTable vat={vat} onEdit={setOpened} />
			)}
			<Button
				onClick={() => setOpened("new")}
				className="fixed right-4 bottom-[85px] z-10 h-14 rounded-full pr-6 pl-5 text-base sm:right-8 sm:bottom-8 [&_svg]:size-5"
			>
				<Plus aria-hidden="true" />
				{texts.add}
			</Button>
			{opened && (
				<ReadingDialog
					vat={{ ...vat, hasReadings: vat.readings.length > 0 }}
					reading={opened === "new" ? undefined : opened}
					onClose={() => setOpened(null)}
				/>
			)}
		</Card>
	);
}

function ReadingsTable({
	vat: { readings, mustWeightUnit },
	onEdit,
}: {
	vat: Pick<FermentationDetail, "mustWeightUnit" | "readings">;
	onEdit: (reading: VatReading) => void;
}) {
	const { translations, locale } = useTranslations();
	const { readings: texts, units, measures } = translations.cantina;
	const { formatDateTime } = useLocalDateFormat();
	const hasSugarTests = readings.some((reading) => reading.sugarGL !== null);
	const formatCell = (value: number | null) =>
		value === null ? "–" : formatNumber(value, locale);

	return (
		<table className="w-full border-collapse text-sm">
			<thead>
				<tr className="border-b text-xs text-neutral-600 [&_th]:font-medium">
					<th scope="col" className="py-2 text-left">
						{texts.when}
					</th>
					<th scope="col" className={NUMBER_CELL}>
						{units[mustWeightUnit]}
					</th>
					<th scope="col" className={NUMBER_CELL}>
						°C
					</th>
					<th scope="col" className={NUMBER_CELL}>
						{measures.ph}
					</th>
					{hasSugarTests && (
						<th scope="col" className={NUMBER_CELL}>
							g/L
						</th>
					)}
					<th scope="col">
						<span className="sr-only">{texts.editTitle}</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{readings.map((reading) => {
					const date = formatDateTime(reading.measuredAt);
					return (
						<tr key={reading.id} className="border-b last:border-b-0">
							<th
								scope="row"
								className="py-1 text-left font-normal text-neutral-700"
							>
								{date}
							</th>
							<td className={`${NUMBER_CELL} font-semibold`}>
								{reading.mustWeight === null
									? "–"
									: formatMustWeight(
											reading.mustWeight,
											mustWeightUnit,
											locale,
										)}
							</td>
							<td className={NUMBER_CELL}>
								{formatCell(reading.temperatureC)}
							</td>
							<td className={NUMBER_CELL}>{formatCell(reading.ph)}</td>
							{hasSugarTests && (
								<td className={NUMBER_CELL}>{formatCell(reading.sugarGL)}</td>
							)}
							<td className="w-11 py-0.5">
								<EditButton
									label={texts.edit.replace("{date}", date)}
									onClick={() => onEdit(reading)}
								/>
							</td>
						</tr>
					);
				})}
			</tbody>
		</table>
	);
}

export function EditButton({
	label,
	onClick,
}: {
	label: string;
	onClick: () => void;
}) {
	// Deleting what it edits takes the button away while it has focus.
	const ref = useKeepFocusInArea<HTMLButtonElement>();
	return (
		<Button
			ref={ref}
			variant="ghost"
			size="icon"
			aria-label={label}
			onClick={onClick}
			className="size-11 text-neutral-600"
		>
			<Pencil aria-hidden="true" />
		</Button>
	);
}
