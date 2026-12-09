"use client";

import { MustWeightUnit } from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import { NumberField } from "@/components/ui/form-fields";

interface MeasureFieldProps {
	value: string;
	onChange: (value: string) => void;
	hasError: boolean;
}

export function MustWeightField({
	unit,
	hasError,
	...field
}: MeasureFieldProps & { unit: MustWeightUnit }) {
	const { measures, units, errors } =
		useTranslations().translations.cantinanana;
	const isDensity = unit === MustWeightUnit.DENSITY;

	return (
		<NumberField
			{...field}
			label={isDensity ? units.DENSITY : measures.mustWeight}
			suffix={isDensity ? undefined : units[unit]}
			// Alcohol is lighter than water: the hydrometer ends below 0 (density: below 1).
			canBeNegative={!isDensity}
			error={hasError && errors.mustWeight}
		/>
	);
}

export function TemperatureField({ hasError, ...field }: MeasureFieldProps) {
	const { measures, errors } = useTranslations().translations.cantinanana;

	return (
		<NumberField
			{...field}
			label={measures.temperature}
			suffix="°C"
			error={hasError && errors.temperature}
		/>
	);
}
