"use client";

import {
	FermentationMode,
	FermentationStandard,
	WineColor,
} from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import { toDayInput } from "@/lib/cantinanana/date-inputs";
import { getStandard } from "@/lib/cantinanana/fermentation-schemas";
import { getErrorText } from "@/lib/cantinanana/issue-paths";
import { ChoiceField, TextField } from "@/components/ui/form-fields";
import { MustWeightField, TemperatureField } from "./measure-fields";
import { MustWeightUnitField } from "./must-weight-unit-field";
import type { NewVatStepProps } from "./new-vat-dialog";
import { WineColorDot } from "./wine-color-dot";

/** Everything a vat needs. */
export function NewVatQuestions({ form, onChange, errors }: NewVatStepProps) {
	const texts = useTranslations().translations.cantinanana;
	const { newVat } = texts;
	const today = toDayInput(new Date());

	return (
		<>
			<TextField
				label={newVat.name}
				placeholder={newVat.namePlaceholder}
				maxLength={100}
				value={form.name}
				onChange={(name) => onChange({ name })}
				error={getErrorText(errors, { name: texts.errors.name })}
			/>
			<ChoiceField
				label={newVat.color}
				choices={Object.values(WineColor).map((color) => ({
					value: color,
					label: texts.colors[color],
					icon: <WineColorDot color={color} />,
				}))}
				value={form.color}
				onChange={(color) => onChange({ color })}
				error={getErrorText(errors, { color: texts.errors.color })}
			/>
			<ChoiceField
				label={newVat.mode}
				className="grid-cols-1"
				choices={Object.values(FermentationMode).map((mode) => ({
					value: mode,
					label: texts.modes[mode],
					description: texts.modeDescriptions[mode],
				}))}
				value={form.mode}
				onChange={(mode) => mode && onChange({ mode })}
			/>
			<ChoiceField
				label={newVat.standard}
				className="grid-cols-2"
				choices={Object.values(FermentationStandard)
					.filter((standard) => getStandard(form.mode, standard) === standard)
					.map((standard) => ({
						value: standard,
						label: texts.standards[standard],
					}))}
				value={getStandard(form.mode, form.standard)}
				onChange={(standard) => standard && onChange({ standard })}
				hint={
					form.mode === FermentationMode.INOCULATED
						? newVat.inoculatedWarning
						: undefined
				}
			/>
			<div className="grid gap-6 sm:grid-cols-2 sm:gap-3">
				<TextField
					type="date"
					label={newVat.harvestedAt}
					max={today}
					value={form.harvestedOn}
					onChange={(harvestedOn) => onChange({ harvestedOn })}
					hint={newVat.harvestedAtHint}
					error={getErrorText(errors, { harvestedAt: texts.errors.date })}
				/>
				<TextField
					type="date"
					label={newVat.filledAt}
					max={today}
					value={form.filledOn}
					onChange={(filledOn) => onChange({ filledOn })}
					error={getErrorText(errors, {
						filledAt: texts.errors.date,
						filledBeforeHarvest: texts.errors.filledBeforeHarvest,
					})}
				/>
			</div>
			<fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
				<legend className="mb-3 p-0 text-base font-semibold">
					{newVat.firstReading}
				</legend>
				<MustWeightUnitField
					value={form.mustWeightUnit}
					onChange={(mustWeightUnit) => onChange({ mustWeightUnit })}
				/>
				<MustWeightField
					unit={form.mustWeightUnit}
					value={form.mustWeight}
					onChange={(mustWeight) => onChange({ mustWeight })}
					hasError={errors.has("mustWeight")}
				/>
				<TemperatureField
					value={form.temperature}
					onChange={(temperature) => onChange({ temperature })}
					hasError={errors.has("temperatureC")}
				/>
				<p className="m-0 text-xs leading-4 text-neutral-600">
					{texts.measures.hydrometerHint}
				</p>
			</fieldset>
		</>
	);
}
