"use client";

import { useTranslations } from "@/contexts/translations-context";
import { toSo2Dose } from "@/lib/cantinanana/addition-data";
import { type So2Form, so2Forms } from "@/lib/cantinanana/fermentation-schemas";
import { formatNumber } from "@/lib/cantinanana/format";
import { parseDecimal } from "@/lib/cantinanana/parse-number";
import { ChoiceField, NumberField } from "./form-fields";

/** A dose of SO₂ or of metabisulfite, with the SO₂ it stands for (D10). */
export function So2DoseFields({
	form,
	onFormChange,
	dose,
	onDoseChange,
	hasError,
	isOptional,
}: {
	form: So2Form;
	onFormChange: (form: So2Form) => void;
	dose: string;
	onDoseChange: (dose: string) => void;
	hasError: boolean;
	isOptional?: boolean;
}) {
	const { translations, locale } = useTranslations();
	const {
		additions,
		doseUnits,
		errors,
		so2Forms: labels,
	} = translations.cantinanana;
	const typedDose = parseDecimal(dose);

	return (
		<>
			<ChoiceField
				label={additions.so2Form}
				className="grid-cols-2"
				choices={so2Forms.map((value) => ({ value, label: labels[value] }))}
				value={form}
				onChange={(picked) => picked && onFormChange(picked)}
			/>
			<NumberField
				label={additions.dose}
				suffix={doseUnits.G_PER_HL}
				isOptional={isOptional}
				value={dose}
				onChange={onDoseChange}
				error={hasError && errors.doseGPerHl}
				hint={
					form === "METABISULFITE" && typedDose
						? additions.so2Equivalent.replace(
								"{dose}",
								formatNumber(toSo2Dose(typedDose, form), locale),
							)
						: undefined
				}
			/>
		</>
	);
}
