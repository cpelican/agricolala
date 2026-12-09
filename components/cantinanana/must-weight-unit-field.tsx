"use client";

import { MustWeightUnit } from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import { ChoiceField } from "@/components/ui/form-fields";

export function MustWeightUnitField({
	value,
	onChange,
}: {
	value: MustWeightUnit;
	onChange: (unit: MustWeightUnit) => void;
}) {
	const { newVat, units } = useTranslations().translations.cantinanana;

	return (
		<ChoiceField
			label={newVat.unit}
			className="grid-cols-2 sm:grid-cols-4"
			choices={Object.values(MustWeightUnit).map((unit) => ({
				value: unit,
				label: units[unit],
			}))}
			value={value}
			onChange={(unit) => unit && onChange(unit)}
		/>
	);
}
