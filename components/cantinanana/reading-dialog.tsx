"use client";

import type { MustWeightUnit } from "@prisma/client";
import { startOfDay } from "date-fns";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import {
	createReading,
	deleteReading,
	updateReading,
} from "@/lib/cantinanana/actions-fermentations";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { readingSchema } from "@/lib/cantinanana/fermentation-schemas";
import { getErrorText, getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { EntryDialog } from "./entry-dialog";
import { NumberField, TextField } from "@/components/ui/form-fields";
import { MustWeightField, TemperatureField } from "./measure-fields";
import { MustWeightUnitField } from "./must-weight-unit-field";
import {
	getReadingForm,
	type ReadingForm,
	toReadingAnswers,
	type VatReading,
} from "./reading-form";
import { useMomentField } from "./use-moment-field";

/** Adds a reading, or edits `reading`. Mount it while open. */
export function ReadingDialog({
	vat,
	reading,
	onClose,
}: {
	vat: Pick<FermentationDetail, "id" | "mustWeightUnit" | "filledAt"> & {
		hasReadings: boolean;
	};
	reading?: VatReading;
	onClose: () => void;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
	const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());
	const { getMoment, ...momentField } = useMomentField(
		reading?.measuredAt,
		() => setErrors(new Set()),
	);
	const [unit, setUnit] = useState(vat.mustWeightUnit);
	const [form, setForm] = useState(() => getReadingForm(reading, unit, locale));

	const getSave = () => {
		const result = readingSchema(unit, startOfDay(vat.filledAt)).safeParse(
			toReadingAnswers(form, getMoment()),
		);
		if (!result.success) {
			setErrors(getIssuePaths(result.error));
			return null;
		}
		return async () => {
			if (reading) {
				await updateReading(reading.id, result.data);
			} else {
				await createReading(vat.id, result.data, unit);
			}
		};
	};

	return (
		<EntryDialog
			texts={texts.readings}
			errors={errors}
			getSave={getSave}
			remove={reading && (() => deleteReading(reading.id))}
			onClose={onClose}
		>
			{/* The unit is fixed once the vat has readings. */}
			{!vat.hasReadings && (
				<MustWeightUnitField
					value={unit}
					onChange={(picked) => {
						setErrors(new Set());
						setUnit(picked);
					}}
				/>
			)}
			<MeasureFields
				unit={unit}
				form={form}
				onChange={(changes) => {
					setErrors(new Set());
					setForm((current) => ({ ...current, ...changes }));
				}}
				errors={errors}
			/>
			<TextField
				{...momentField}
				type="datetime-local"
				label={texts.form.when}
				error={getErrorText(errors, {
					measuredAt: texts.errors.date,
					"measuredAt.beforeFilling": texts.errors.beforeFilling,
				})}
			/>
		</EntryDialog>
	);
}

function MeasureFields({
	unit,
	form,
	onChange,
	errors,
}: {
	unit: MustWeightUnit;
	form: ReadingForm;
	onChange: (changes: Partial<ReadingForm>) => void;
	errors: ReadonlySet<string>;
}) {
	const texts = useTranslations().translations.cantinanana;

	return (
		<>
			<MustWeightField
				unit={unit}
				value={form.mustWeight}
				onChange={(mustWeight) => onChange({ mustWeight })}
				hasError={errors.has("mustWeight")}
			/>
			<TemperatureField
				value={form.temperature}
				onChange={(temperature) => onChange({ temperature })}
				hasError={errors.has("temperatureC")}
			/>
			<div className="grid grid-cols-2 gap-3">
				<NumberField
					label={texts.measures.ph}
					value={form.ph}
					onChange={(ph) => onChange({ ph })}
					error={getErrorText(errors, { ph: texts.errors.ph })}
				/>
				<NumberField
					label={texts.measures.sugar}
					suffix="g/L"
					value={form.sugar}
					onChange={(sugar) => onChange({ sugar })}
					error={getErrorText(errors, { sugarGL: texts.errors.sugar })}
				/>
			</div>
			{errors.has("measures") && (
				<p role="alert" className="m-0 text-sm text-destructive">
					{texts.errors.measures}
				</p>
			)}
		</>
	);
}
