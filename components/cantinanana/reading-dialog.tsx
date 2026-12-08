"use client";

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
import { toMustWeightInput, toNumberInput } from "@/lib/cantinanana/format";
import { getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { parseDecimal } from "@/lib/cantinanana/parse-number";
import { EditDialogFooter } from "./edit-dialog-footer";
import { FormDialog } from "./form-dialog";
import { NumberField, TextField } from "./form-fields";
import { MustWeightField, TemperatureField } from "./measure-fields";
import { MustWeightUnitField } from "./must-weight-unit-field";
import { useMomentField } from "./use-moment-field";
import { useSave } from "./use-save";

export type VatReading = FermentationDetail["readings"][number];

/** Adds a reading, or edits `reading`. Mount it while open. */
export function ReadingDialog({
	vat,
	reading,
	onClose,
}: {
	vat: Pick<FermentationDetail, "id" | "mustWeightUnit" | "startedAt"> & {
		hasReadings: boolean;
	};
	reading?: VatReading;
	onClose: () => void;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
	const { save, isSaving } = useSave();
	const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());
	const { getMoment, ...momentField } = useMomentField(
		reading?.measuredAt,
		() => setErrors(new Set()),
	);
	const [unit, setUnit] = useState(vat.mustWeightUnit);
	const [values, setValues] = useState({
		mustWeight: toMustWeightInput(reading?.mustWeight, unit, locale),
		temperature: toNumberInput(reading?.temperatureC, locale),
		ph: toNumberInput(reading?.ph, locale),
		sugar: toNumberInput(reading?.sugarGL, locale),
	});

	const setValue = (field: keyof typeof values) => (value: string) => {
		setErrors(new Set());
		setValues((current) => ({ ...current, [field]: value }));
	};

	const submit = () => {
		const result = readingSchema(unit, startOfDay(vat.startedAt)).safeParse({
			measuredAt: getMoment(),
			mustWeight: parseDecimal(values.mustWeight),
			temperatureC: parseDecimal(values.temperature),
			ph: parseDecimal(values.ph),
			sugarGL: parseDecimal(values.sugar),
		});
		if (!result.success) {
			setErrors(getIssuePaths(result.error));
			return;
		}
		void save(
			async () => {
				if (reading) {
					await updateReading(reading.id, result.data);
				} else {
					await createReading(vat.id, result.data, unit);
				}
			},
			texts.readings.saved,
			onClose,
		);
	};

	return (
		<FormDialog
			title={reading ? texts.readings.editTitle : texts.readings.newTitle}
			description={texts.readings.description}
			onClose={onClose}
			onSubmit={submit}
			errors={errors}
			isSaving={isSaving}
			footer={
				<EditDialogFooter
					isSaving={isSaving}
					onCancel={onClose}
					deletion={
						reading && {
							title: texts.readings.deleteTitle,
							onConfirm: () =>
								void save(
									() => deleteReading(reading.id),
									texts.readings.deleted,
									onClose,
								),
						}
					}
				/>
			}
		>
			{/* The unit is fixed once the vat has readings (D1). */}
			{!vat.hasReadings && (
				<MustWeightUnitField
					value={unit}
					onChange={(picked) => {
						setErrors(new Set());
						setUnit(picked);
					}}
				/>
			)}
			<MustWeightField
				unit={unit}
				value={values.mustWeight}
				onChange={setValue("mustWeight")}
				hasError={errors.has("mustWeight")}
			/>
			<TemperatureField
				value={values.temperature}
				onChange={setValue("temperature")}
				hasError={errors.has("temperatureC")}
			/>
			<div className="grid grid-cols-2 gap-3">
				<NumberField
					label={texts.measures.ph}
					value={values.ph}
					onChange={setValue("ph")}
					error={errors.has("ph") && texts.errors.ph}
				/>
				<NumberField
					label={texts.measures.sugar}
					suffix="g/L"
					value={values.sugar}
					onChange={setValue("sugar")}
					error={errors.has("sugarGL") && texts.errors.sugar}
				/>
			</div>
			{errors.has("measures") && (
				<p role="alert" className="m-0 text-sm text-destructive">
					{texts.errors.measures}
				</p>
			)}
			<TextField
				{...momentField}
				type="datetime-local"
				label={texts.form.when}
				error={
					(errors.has("measuredAt") && texts.errors.date) ||
					(errors.has("measuredAt.beforeStart") && texts.errors.beforeStart)
				}
			/>
		</FormDialog>
	);
}
