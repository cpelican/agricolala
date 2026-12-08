"use client";

import { FermentationAdditionKind } from "@prisma/client";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import {
	createAddition,
	deleteAddition,
	updateAddition,
} from "@/lib/cantinanana/actions-additions";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { formatDose } from "@/lib/cantinanana/dose";
import type { AdvisedAddition } from "@/lib/cantinanana/advice-levels";
import { HULLS_DOSE } from "@/lib/cantinanana/fermentation-advice";
import {
	type AdditionInput,
	additionSchema,
	hasDose,
} from "@/lib/cantinanana/fermentation-schemas";
import { fillText } from "@/lib/cantinanana/format";
import { getErrorText, getIssuePaths } from "@/lib/cantinanana/issue-paths";
import {
	type AdditionForm,
	changeKind,
	getAdditionForm,
	hasSavedSo2Dose,
	toAdditionAnswers,
	type VatAddition,
} from "./addition-form";
import {
	DemeterWarning,
	getNewTitle,
	getPrefilledForm,
} from "./advised-addition";
import { EntryDialog } from "./entry-dialog";
import { ChoiceField, NumberField, TextField } from "./form-fields";
import { OrganicYeastField } from "./new-vat-details";
import { So2DoseFields } from "./so2-dose-fields";
import { So2DoseNote } from "./so2-dose-note";
import { useStandardQuestion } from "./standard-question";
import { useMomentField } from "./use-moment-field";

// Most likely first, for a vat that already ferments.
const kinds = [
	FermentationAdditionKind.YEAST_HULLS,
	FermentationAdditionKind.AERATION,
	FermentationAdditionKind.PIED_DE_CUVE,
	FermentationAdditionKind.YEAST,
	FermentationAdditionKind.INERT_GAS,
	FermentationAdditionKind.SO2,
	FermentationAdditionKind.OTHER,
];

/**
 * Adds an addition, or edits `addition`. `advised` is the advice it is recorded from, which
 * settles what was added. Mount it while open.
 */
export function AdditionDialog({
	vat,
	addition,
	advised,
	onClose,
}: {
	vat: Pick<FermentationDetail, "id" | "standard" | "color" | "additions">;
	addition?: VatAddition;
	advised?: AdvisedAddition;
	onClose: () => void;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
	const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());
	const { getMoment, ...momentField } = useMomentField(addition?.addedAt, () =>
		setErrors(new Set()),
	);
	const [form, setForm] = useState(() =>
		getAdditionForm(addition, locale, getPrefilledForm(advised, texts)),
	);

	const { sendOrAsk, question } = useStandardQuestion(
		(answers: AdditionInput, standard) =>
			addition
				? updateAddition(addition.id, answers, standard)
				: createAddition(vat.id, answers, advised, standard),
		onClose,
	);

	const change = (changes: Partial<AdditionForm>) => {
		setErrors(new Set());
		setForm((current) => ({ ...current, ...changes }));
	};

	const getSave = () => {
		const result = additionSchema.safeParse(
			toAdditionAnswers(form, getMoment()),
		);
		if (!result.success) {
			setErrors(getIssuePaths(result.error));
			return null;
		}
		return () => sendOrAsk(result.data);
	};

	return (
		<EntryDialog
			texts={{ ...texts.additions, newTitle: getNewTitle(advised, texts) }}
			errors={errors}
			getSave={getSave}
			remove={addition && (() => deleteAddition(addition.id))}
			onClose={onClose}
		>
			{question}
			<DemeterWarning
				vat={vat}
				kind={form.kind}
				addition={addition}
				advised={advised}
			/>
			{!advised && (
				<ChoiceField
					label={texts.additions.kind}
					className="grid-cols-2"
					choices={kinds.map((value) => ({
						value,
						label: texts.additionKinds[value],
					}))}
					value={form.kind}
					onChange={(picked) => picked && change(changeKind(form, picked))}
				/>
			)}
			{/* Lees are counted in % of the volume, which this dose is not. */}
			{advised !== "FRESH_LEES" && (
				<DoseFields
					form={form}
					onChange={change}
					errors={errors}
					isAlreadySo2={hasSavedSo2Dose(addition)}
				/>
			)}
			{form.kind === FermentationAdditionKind.SO2 && (
				<So2DoseNote vat={vat} form={form} editedId={addition?.id} />
			)}
			<TextField
				isOptional
				label={texts.additions.product}
				maxLength={100}
				value={form.productName}
				onChange={(productName) => change({ productName })}
				error={getErrorText(errors, { productName: texts.errors.product })}
			/>
			{form.kind === FermentationAdditionKind.YEAST && !advised && (
				<OrganicYeastField
					checked={form.isOrganic}
					onChange={(isOrganic) => change({ isOrganic })}
				/>
			)}
			<TextField
				{...momentField}
				type="datetime-local"
				label={texts.form.when}
				error={getErrorText(errors, { addedAt: texts.errors.date })}
			/>
		</EntryDialog>
	);
}

function DoseFields({
	form: { kind, dose, so2Form },
	onChange,
	errors,
	isAlreadySo2,
}: {
	form: AdditionForm;
	onChange: (changes: Partial<AdditionForm>) => void;
	errors: ReadonlySet<string>;
	isAlreadySo2: boolean;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;

	if (!hasDose(kind)) {
		return null;
	}
	if (kind === FermentationAdditionKind.SO2) {
		return (
			<So2DoseFields
				isOptional
				isAlreadySo2={isAlreadySo2}
				form={so2Form}
				onFormChange={(picked) => onChange({ so2Form: picked })}
				dose={dose}
				onDoseChange={(typed) => onChange({ dose: typed })}
				hasError={errors.has("dose")}
			/>
		);
	}
	const unit =
		kind === FermentationAdditionKind.PIED_DE_CUVE
			? {
					label: texts.doseUnits.PERCENT_VOLUME,
					error: texts.errors.dosePercent,
				}
			: { label: texts.doseUnits.G_PER_HL, error: texts.errors.doseGPerHl };
	return (
		<NumberField
			isOptional
			label={texts.additions.dose}
			suffix={unit.label}
			value={dose}
			onChange={(typed) => onChange({ dose: typed })}
			hint={
				kind === FermentationAdditionKind.YEAST_HULLS
					? fillText(texts.advice.hullsLimit, {
							limit: formatDose(
								{ min: HULLS_DOSE.max, max: HULLS_DOSE.max },
								locale,
							),
						})
					: undefined
			}
			error={getErrorText(errors, { dose: unit.error })}
		/>
	);
}
