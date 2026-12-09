"use client";

import { GrapeHealth, TemperatureControl } from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import { ChoiceField, NumberField } from "@/components/ui/form-fields";

// The details of a vat that an advice uses, asked when it is created and on its page.

interface DetailFieldProps<Value> {
	value: Value;
	onChange: (value: Value) => void;
}

export function VolumeField({
	hasError,
	...field
}: DetailFieldProps<string> & { hasError: boolean }) {
	const { newVat, errors } = useTranslations().translations.cantinanana;
	return (
		<NumberField
			{...field}
			label={newVat.volume}
			suffix={newVat.litres}
			error={hasError && errors.volume}
		/>
	);
}

export function GrapeHealthField(props: DetailFieldProps<GrapeHealth | null>) {
	const texts = useTranslations().translations.cantinanana;
	return (
		<ChoiceField
			{...props}
			isOptional
			label={texts.newVat.grapeHealth}
			choices={Object.values(GrapeHealth).map((value) => ({
				value,
				label: texts.grapeHealth[value],
			}))}
		/>
	);
}

export function TemperatureControlField(
	props: DetailFieldProps<TemperatureControl | null>,
) {
	const texts = useTranslations().translations.cantinanana;
	return (
		<ChoiceField
			{...props}
			isOptional
			label={texts.newVat.temperatureControl}
			className="grid-cols-2 sm:grid-cols-4"
			choices={Object.values(TemperatureControl).map((value) => ({
				value,
				label: texts.temperatureControl[value],
			}))}
		/>
	);
}
