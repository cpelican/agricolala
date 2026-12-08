"use client";

import type { MustWeightUnit } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/contexts/translations-context";
import { createFermentation } from "@/lib/cantinanana/actions-fermentations";
import { toDayInput } from "@/lib/cantinanana/date-inputs";
import { createFermentationSchema } from "@/lib/cantinanana/fermentation-schemas";
import { getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { FOOTER_BUTTON, FormDialog } from "./form-dialog";
import { NewVatDetails } from "./new-vat-details";
import {
	getInitialForm,
	type NewVatForm,
	toDetails,
	toRequiredAnswers,
} from "./new-vat-form";
import { NewVatQuestions } from "./new-vat-questions";
import { useSave } from "./use-save";

// "Create the vat" appears where "Continue" was: a double tap must not press both.
const DOUBLE_TAP_MS = 500;

const noErrors: ReadonlySet<string> = new Set();

export interface NewVatStepProps {
	form: NewVatForm;
	onChange: (changes: Partial<NewVatForm>) => void;
	/** Paths of the answers that `createFermentationSchema` refused. */
	errors: ReadonlySet<string>;
}

/** Two steps: the seven questions a vat needs, then details that can be skipped (D12). */
export function NewVatDialog({
	defaultUnit,
	onClose,
}: {
	defaultUnit: MustWeightUnit;
	onClose: () => void;
}) {
	const router = useRouter();
	const { translations, locale } = useTranslations();
	const { newVat } = translations.cantinanana;
	const { save, isSaving } = useSave();
	const [step, setStep] = useState<1 | 2>(1);
	const [canCreate, setCanCreate] = useState(false);
	const [form, setForm] = useState(() => getInitialForm(defaultUnit));
	const [errors, setErrors] = useState(noErrors);

	useEffect(() => {
		if (step === 2) {
			const timer = setTimeout(() => setCanCreate(true), DOUBLE_TAP_MS);
			return () => clearTimeout(timer);
		}
	}, [step]);

	const validate = (hasDetails: boolean) => {
		// The schema is the one the action runs: it also turns "no answer" into errors.
		const answers = {
			...toRequiredAnswers(form),
			details: hasDetails ? toDetails(form) : undefined,
		};
		const result = createFermentationSchema.safeParse(answers);
		const issues = result.success ? noErrors : getIssuePaths(result.error);
		if (form.harvestedOn > toDayInput(new Date())) {
			setErrors(new Set([...issues, "harvestedAt"]));
			return null;
		}
		setErrors(issues);
		return result.success ? result.data : null;
	};

	const goToDetails = () => {
		if (validate(false)) {
			setCanCreate(false);
			setStep(2);
		}
	};

	const create = (hasDetails: boolean) => {
		const vat = validate(hasDetails);
		if (!vat) {
			return;
		}
		void save(
			() => createFermentation({ ...vat, harvestedAt: form.harvestedOn }),
			newVat.created,
			({ id }) => {
				onClose();
				router.push(`/${locale}/cantinanana/fermentations/${id}`);
			},
		);
	};

	const stepProps: NewVatStepProps = {
		form,
		errors,
		onChange: (changes) => {
			setErrors(noErrors);
			setForm((current) => ({ ...current, ...changes }));
		},
	};
	const stepLabel = newVat.step.replace("{step}", String(step));

	if (step === 1) {
		return (
			<FormDialog
				key={step}
				title={newVat.title}
				description={stepLabel}
				onClose={onClose}
				onSubmit={goToDetails}
				errors={errors}
				footer={
					<Button type="submit" className={FOOTER_BUTTON}>
						{newVat.next}
					</Button>
				}
			>
				<NewVatQuestions {...stepProps} />
			</FormDialog>
		);
	}

	return (
		<FormDialog
			key={step}
			title={newVat.detailsTitle}
			description={`${stepLabel} · ${newVat.detailsDescription}`}
			onClose={onClose}
			onSubmit={() => create(true)}
			errors={errors}
			isSaving={isSaving}
			footer={
				<>
					<Button
						type="button"
						variant="ghost"
						className="mr-auto h-12 px-3 text-base"
						disabled={isSaving}
						onClick={() => {
							setErrors(noErrors);
							setStep(1);
						}}
					>
						{newVat.back}
					</Button>
					<Button
						type="button"
						variant="outline"
						className="h-12 px-4 text-base"
						disabled={isSaving || !canCreate}
						onClick={() => create(false)}
					>
						{newVat.skip}
					</Button>
					<Button
						type="submit"
						className="h-12 px-4 text-base"
						disabled={isSaving || !canCreate}
					>
						{newVat.create}
					</Button>
				</>
			}
		>
			<NewVatDetails {...stepProps} />
		</FormDialog>
	);
}
