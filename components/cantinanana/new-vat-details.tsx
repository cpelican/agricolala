"use client";

import {
	FermentationMode,
	GrapeHealth,
	GrapeSorting,
	TemperatureControl,
} from "@prisma/client";
import { Checkbox } from "@/components/ui/checkbox";
import { useTranslations } from "@/contexts/translations-context";
import { toDayInput } from "@/lib/cantinanana/date-inputs";
import { getErrorText } from "@/lib/cantinanana/issue-paths";
import { ChoiceField, NumberField, TextField } from "./form-fields";
import type { NewVatStepProps } from "./new-vat-dialog";
import { getProtectedOn, protections } from "./new-vat-form";
import { So2DoseFields } from "./so2-dose-fields";

/** Only the details that apply to the mode. Each can stay empty. */
export function NewVatDetails(step: NewVatStepProps) {
	const { form, onChange, errors } = step;
	const texts = useTranslations().translations.cantinanana;
	const { newVat } = texts;

	return (
		<>
			{form.mode === FermentationMode.PIED_DE_CUVE && (
				<PiedDeCuveFields {...step} />
			)}
			{form.mode === FermentationMode.INOCULATED && <YeastFields {...step} />}
			<NumberField
				label={newVat.volume}
				suffix={newVat.litres}
				value={form.volume}
				onChange={(volume) => onChange({ volume })}
				error={getErrorText(errors, { "details.volumeL": texts.errors.volume })}
			/>
			<ChoiceField
				isOptional
				label={newVat.grapeHealth}
				choices={Object.values(GrapeHealth).map((value) => ({
					value,
					label: texts.grapeHealth[value],
				}))}
				value={form.grapeHealth}
				onChange={(grapeHealth) => onChange({ grapeHealth })}
			/>
			<ChoiceField
				isOptional
				label={newVat.sorting}
				choices={Object.values(GrapeSorting).map((value) => ({
					value,
					label: texts.sorting[value],
				}))}
				value={form.sorting}
				onChange={(sorting) => onChange({ sorting })}
			/>
			<ProtectionFields {...step} />
			<ChoiceField
				isOptional
				label={newVat.temperatureControl}
				className="grid-cols-2 sm:grid-cols-4"
				choices={Object.values(TemperatureControl).map((value) => ({
					value,
					label: texts.temperatureControl[value],
				}))}
				value={form.temperatureControl}
				onChange={(temperatureControl) => onChange({ temperatureControl })}
			/>
			<NumberField
				label={newVat.ph}
				value={form.ph}
				onChange={(ph) => onChange({ ph })}
				error={getErrorText(errors, { "details.ph": texts.errors.ph })}
			/>
		</>
	);
}

function PiedDeCuveFields({ form, onChange, errors }: NewVatStepProps) {
	const texts = useTranslations().translations.cantinanana;
	const { newVat } = texts;
	const today = toDayInput(new Date());

	return (
		<>
			<TextField
				type="date"
				label={newVat.piedDeCuveStartedAt}
				max={today}
				value={form.piedDeCuveOn}
				onChange={(piedDeCuveOn) => onChange({ piedDeCuveOn })}
				error={getErrorText(errors, {
					"details.piedDeCuve.addedAt": texts.errors.date,
				})}
			/>
			<NumberField
				label={newVat.piedDeCuveShare}
				suffix="%"
				value={form.piedDeCuveShare}
				onChange={(piedDeCuveShare) => onChange({ piedDeCuveShare })}
				error={getErrorText(errors, {
					"details.piedDeCuve.dose": texts.errors.dosePercent,
				})}
			/>
		</>
	);
}

function YeastFields({ form, onChange, errors }: NewVatStepProps) {
	const texts = useTranslations().translations.cantinanana;
	const { newVat } = texts;

	return (
		<>
			<TextField
				label={newVat.yeastProduct}
				maxLength={100}
				value={form.yeastProduct}
				onChange={(yeastProduct) => onChange({ yeastProduct })}
				error={getErrorText(errors, {
					"details.yeast.productName": texts.errors.product,
				})}
			/>
			<NumberField
				label={newVat.yeastDose}
				suffix={texts.doseUnits.G_PER_HL}
				value={form.yeastDose}
				onChange={(yeastDose) => onChange({ yeastDose })}
				error={getErrorText(errors, {
					"details.yeast.dose": texts.errors.doseGPerHl,
				})}
			/>
			<OrganicYeastField
				checked={form.isYeastOrganic}
				onChange={(isYeastOrganic) => onChange({ isYeastOrganic })}
			/>
		</>
	);
}

function ProtectionFields({ form, onChange, errors }: NewVatStepProps) {
	const texts = useTranslations().translations.cantinanana;
	const { newVat } = texts;
	const today = toDayInput(new Date());
	const protectionLabels = {
		NONE: newVat.protectionNone,
		INERT_GAS: texts.additionKinds.INERT_GAS,
		SO2: texts.additionKinds.SO2,
	};

	return (
		<>
			<ChoiceField
				isOptional
				label={newVat.protection}
				choices={protections.map((value) => ({
					value,
					label: protectionLabels[value],
				}))}
				value={form.protection}
				onChange={(protection) => onChange({ protection })}
			/>
			{form.protection === "SO2" && (
				<So2DoseFields
					form={form.so2Form}
					onFormChange={(so2Form) => onChange({ so2Form })}
					dose={form.so2Dose}
					onDoseChange={(so2Dose) => onChange({ so2Dose })}
					hasError={errors.has("details.protection.dose")}
				/>
			)}
			{(form.protection === "SO2" || form.protection === "INERT_GAS") && (
				<TextField
					type="date"
					label={newVat.protectedAt}
					max={today}
					value={getProtectedOn(form)}
					onChange={(protectedOn) => onChange({ protectedOn })}
					error={getErrorText(errors, {
						"details.protection.addedAt": texts.errors.date,
					})}
				/>
			)}
		</>
	);
}

export function OrganicYeastField({
	checked,
	onChange,
}: {
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	const { newVat } = useTranslations().translations.cantinanana;

	return (
		<label className="flex min-h-11 items-center gap-3 text-base">
			<Checkbox
				checked={checked}
				onCheckedChange={(state) => onChange(state === true)}
				className="size-6"
			/>
			{newVat.organicYeast}
		</label>
	);
}
