"use client";

import { FermentationAdditionKind } from "@prisma/client";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import {
	createAddition,
	deleteAddition,
	updateAddition,
} from "@/lib/cantinanana/actions-fermentations";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import {
	additionSchema,
	hasDose,
	type So2Form,
} from "@/lib/cantinanana/fermentation-schemas";
import { toNumberInput } from "@/lib/cantinanana/format";
import { getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { parseDecimal } from "@/lib/cantinanana/parse-number";
import { EditDialogFooter } from "./edit-dialog-footer";
import { FormDialog } from "./form-dialog";
import { ChoiceField, NumberField, TextField } from "./form-fields";
import { OrganicYeastField } from "./new-vat-details";
import { So2DoseFields } from "./so2-dose-fields";
import { useMomentField } from "./use-moment-field";
import { useSave } from "./use-save";

export type VatAddition = FermentationDetail["additions"][number];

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

/** Adds an addition, or edits `addition`. Mount it while open. */
export function AdditionDialog({
	vatId,
	addition,
	onClose,
}: {
	vatId: string;
	addition?: VatAddition;
	onClose: () => void;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
	const { save, isSaving } = useSave();
	const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());
	const { getMoment, ...momentField } = useMomentField(addition?.addedAt, () =>
		setErrors(new Set()),
	);
	const [kind, setKind] = useState(
		addition?.kind ?? FermentationAdditionKind.YEAST_HULLS,
	);
	const [productName, setProductName] = useState(addition?.productName ?? "");
	const [dose, setDose] = useState(toNumberInput(addition?.dose, locale));
	const [so2Form, setSo2Form] = useState<So2Form>("SO2");
	const [isOrganic, setIsOrganic] = useState(addition?.organic ?? false);

	const isPiedDeCuve = kind === FermentationAdditionKind.PIED_DE_CUVE;
	const isSo2 = kind === FermentationAdditionKind.SO2;
	// Already converted to SO₂ (D10): asking again what was weighed would convert it twice.
	const isSavedSo2Dose =
		addition?.kind === FermentationAdditionKind.SO2 && addition.dose !== null;

	const changeDose = (typed: string) => {
		setErrors(new Set());
		setDose(typed);
	};

	const submit = () => {
		const result = additionSchema.safeParse({
			kind,
			addedAt: getMoment(),
			productName,
			dose: hasDose(kind) ? parseDecimal(dose) : undefined,
			so2Form: isSo2 ? so2Form : undefined,
			organic: kind === FermentationAdditionKind.YEAST ? isOrganic : undefined,
		});
		if (!result.success) {
			setErrors(getIssuePaths(result.error));
			return;
		}
		void save(
			async () => {
				if (addition) {
					await updateAddition(addition.id, result.data);
				} else {
					await createAddition(vatId, result.data);
				}
			},
			texts.additions.saved,
			onClose,
		);
	};

	return (
		<FormDialog
			title={addition ? texts.additions.editTitle : texts.additions.newTitle}
			description={texts.additions.description}
			onClose={onClose}
			onSubmit={submit}
			errors={errors}
			isSaving={isSaving}
			footer={
				<EditDialogFooter
					isSaving={isSaving}
					onCancel={onClose}
					deletion={
						addition && {
							title: texts.additions.deleteTitle,
							onConfirm: () =>
								void save(
									() => deleteAddition(addition.id),
									texts.additions.deleted,
									onClose,
								),
						}
					}
				/>
			}
		>
			<ChoiceField
				label={texts.additions.kind}
				className="grid-cols-2"
				choices={kinds.map((value) => ({
					value,
					label: texts.additionKinds[value],
				}))}
				value={kind}
				onChange={(picked) => {
					if (picked) {
						setErrors(new Set());
						setKind(picked);
						// The dose changes unit: 30 g/hL is not 30 % of the volume.
						if (
							isPiedDeCuve !==
							(picked === FermentationAdditionKind.PIED_DE_CUVE)
						) {
							setDose("");
						}
					}
				}}
			/>
			{isSo2 && (
				<So2DoseFields
					isOptional
					isAlreadySo2={isSavedSo2Dose}
					form={so2Form}
					onFormChange={setSo2Form}
					dose={dose}
					onDoseChange={changeDose}
					hasError={errors.has("dose")}
				/>
			)}
			{hasDose(kind) && !isSo2 && (
				<NumberField
					isOptional
					label={texts.additions.dose}
					suffix={
						isPiedDeCuve
							? texts.doseUnits.PERCENT_VOLUME
							: texts.doseUnits.G_PER_HL
					}
					value={dose}
					onChange={changeDose}
					error={
						errors.has("dose") &&
						(isPiedDeCuve ? texts.errors.dosePercent : texts.errors.doseGPerHl)
					}
				/>
			)}
			<TextField
				isOptional
				label={texts.additions.product}
				maxLength={100}
				value={productName}
				onChange={(typed) => {
					setErrors(new Set());
					setProductName(typed);
				}}
				error={errors.has("productName") && texts.errors.product}
			/>
			{kind === FermentationAdditionKind.YEAST && (
				<OrganicYeastField checked={isOrganic} onChange={setIsOrganic} />
			)}
			<TextField
				{...momentField}
				type="datetime-local"
				label={texts.form.when}
				error={errors.has("addedAt") && texts.errors.date}
			/>
		</FormDialog>
	);
}
