"use client";

import { ProductDoseUnit, type Disease, type Substance } from "@prisma/client";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { FOOTER_BUTTON, FormDialog } from "@/components/ui/form-dialog";
import { useTranslations } from "@/contexts/translations-context";
import { useToast } from "@/hooks/use-toast";
import { createTreatment } from "@/lib/actions";
import type { CurrentParcelStage } from "@/lib/phenology-observations";
import type {
	ParcelWithTreatments,
	getCachedCompositions,
	getCachedProducts,
} from "@/lib/data-fetcher";
import {
	calculateAdvisedDosePerProduct,
	dedupeDiseaseEntries,
	getDiseaseIdsForProducts,
} from "@/lib/substance-helpers";

import {
	AddTreatmentDialogForm,
	type AddTreatmentDialogFormData,
	type AddTreatmentDialogFormErrors,
	isProductDoseUnit,
} from "./add-treatment-dialog-form";
import {
	buildDefaultFormData,
	defaultErrors,
	validateTreatmentForm,
} from "./add-treatment-form-state";
import {
	TreatmentStageField,
	useTreatmentStage,
} from "./treatment-stage-field";

interface AddTreatmentDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	parcelId?: string;
	parcels?: ParcelWithTreatments[];
	diseases: Pick<Disease, "id" | "name">[];
	products: Awaited<ReturnType<typeof getCachedProducts>>;
	substances: Array<
		Pick<Substance, "id" | "maxDosage" | "name"> & { diseaseIds: string[] }
	>;
	compositions: Awaited<ReturnType<typeof getCachedCompositions>>;
	// Current stage of the user's parcels, to pre-select the picker.
	stages: CurrentParcelStage[];
}

export function AddTreatmentDialog({
	open,
	onOpenChange,
	parcelId,
	parcels,
	diseases,
	products,
	substances,
	compositions,
	stages,
}: AddTreatmentDialogProps) {
	const router = useRouter();
	const { t } = useTranslations();
	const { toast } = useToast();

	const isSubmittingRef = useRef(false);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [errors, setErrors] =
		useState<AddTreatmentDialogFormErrors>(defaultErrors);
	const [formData, setFormData] = useState<AddTreatmentDialogFormData>(() =>
		buildDefaultFormData(parcelId),
	);

	const addDisease = () => {
		setFormData((prev) => ({
			...prev,
			diseases: [...prev.diseases, { diseaseId: "" }],
		}));
	};

	const removeDisease = (index: number) => {
		setFormData((prev) => ({
			...prev,
			diseases: prev.diseases.filter((_, i) => i !== index),
		}));
	};

	const updateDisease = (index: number, diseaseId: string) => {
		setFormData((prev) => ({
			...prev,
			diseases: dedupeDiseaseEntries(
				prev.diseases.map((disease, i) =>
					i === index ? { ...disease, diseaseId } : disease,
				),
			),
		}));
	};

	const addParcel = () => {
		setFormData((prev) => ({
			...prev,
			parcelIds: prev.parcelIds.length === 0 ? [""] : [...prev.parcelIds, ""],
		}));
	};

	const removeParcel = (index: number) => {
		setFormData((prev) => ({
			...prev,
			parcelIds: prev.parcelIds.filter((_, i) => i !== index),
		}));
	};

	const updateParcel = (index: number, newParcelId: string) => {
		setFormData((prev) => ({
			...prev,
			parcelIds: prev.parcelIds.map((id, i) =>
				i === index ? newParcelId : id,
			),
		}));
	};

	const addProduct = () => {
		setFormData((prev) => ({
			...prev,
			productApplications: [
				...prev.productApplications,
				{ productId: "", dose: 0, doseUnit: ProductDoseUnit.GRAM },
			],
		}));
	};

	const syncDiseasesFromProducts = (
		productApplications: AddTreatmentDialogFormData["productApplications"],
	) =>
		getDiseaseIdsForProducts(
			productApplications.map((p) => p.productId),
			compositions,
			substances,
		);

	const removeProduct = (index: number) => {
		setFormData((prev) => {
			const productApplications = prev.productApplications.filter(
				(_, i) => i !== index,
			);
			return {
				...prev,
				productApplications,
				diseases: syncDiseasesFromProducts(productApplications),
			};
		});
	};

	const updateProduct = (
		index: number,
		field: "productId" | "dose" | "doseUnit",
		value: string | number,
	) => {
		setFormData((prev) => {
			const productApplications = prev.productApplications.map((product, i) => {
				if (i !== index) {
					return product;
				}
				if (field === "productId" && typeof value === "string") {
					// Liquid products are entered in ml, solids in g: follow the product's unit.
					const doseUnit =
						products.find((p) => p.id === value)?.doseUnit ??
						ProductDoseUnit.GRAM;
					return { ...product, productId: value, doseUnit };
				}
				if (field === "doseUnit") {
					return isProductDoseUnit(value)
						? { ...product, doseUnit: value }
						: product;
				}
				return { ...product, [field]: value };
			});
			if (field === "productId") {
				return {
					...prev,
					productApplications,
					diseases: syncDiseasesFromProducts(productApplications),
				};
			}
			return { ...prev, productApplications };
		});
	};

	const advisedDosePerProduct = calculateAdvisedDosePerProduct(
		formData.parcelIds,
		compositions,
		products,
		substances,
		parcels || [],
	);

	const selectedParcelIds = parcelId
		? [parcelId]
		: formData.parcelIds.filter(Boolean);
	const stageState = useTreatmentStage(
		stages,
		selectedParcelIds,
		formData.appliedDate ?? new Date(),
		formData.phenologicalStage,
	);

	const validateForm = () => {
		const nextErrors = validateTreatmentForm(formData, t);
		setErrors(nextErrors);
		return Object.values(nextErrors).flat().length === 0;
	};

	const handleSubmit = async () => {
		if (isSubmittingRef.current) {
			return;
		}
		const { appliedDate } = formData;
		if (!validateForm() || !appliedDate) {
			return;
		}

		isSubmittingRef.current = true;
		setIsSubmitting(true);

		const submitData = new FormData();
		// Local calendar date: toISOString() would shift it back a day in UTC+ zones.
		submitData.append("appliedDate", format(appliedDate, "yyyy-MM-dd"));
		selectedParcelIds.forEach((id) => submitData.append("parcelIds", id));
		submitData.append(
			"diseases",
			JSON.stringify(dedupeDiseaseEntries(formData.diseases)),
		);
		submitData.append(
			"productApplications",
			JSON.stringify(formData.productApplications),
		);
		submitData.append("waterDose", formData.waterDose.toString());
		if (stageState.value) {
			submitData.append("phenologicalStage", stageState.value);
		}

		// Close and reset right away for a fast feel; keep a snapshot so the
		// user's input can be restored if the server rejects the treatment.
		const submittedFormData = formData;
		onOpenChange(false);
		setFormData(buildDefaultFormData(parcelId));
		setErrors(defaultErrors);

		try {
			await createTreatment(submitData);
			router.refresh();
			toast({ title: t("treatments.treatmentAdded") });
		} catch (error) {
			console.error("Error creating treatment");
			setFormData(submittedFormData);
			onOpenChange(true);
			toast({
				variant: "destructive",
				title: t("treatments.errors.createFailed"),
				description: error instanceof Error ? error.message : undefined,
			});
		} finally {
			isSubmittingRef.current = false;
			setIsSubmitting(false);
		}
	};

	// A new set only when the errors change: the form scrolls to the first one each time.
	const errorFields = useMemo(
		() =>
			new Set(
				Object.entries(errors)
					.filter(([, messages]) => messages.length > 0)
					.map(([field]) => field),
			),
		[errors],
	);

	if (!open) {
		return null;
	}

	return (
		<FormDialog
			title={t("treatments.addTreatment")}
			description={
				parcelId
					? t("treatments.addTreatmentDescription")
					: t("treatments.addTreatmentFormDescription")
			}
			onClose={() => onOpenChange(false)}
			onSubmit={() => void handleSubmit()}
			errors={errorFields}
			isSaving={isSubmitting}
			footer={
				<>
					<Button
						type="button"
						variant="outline"
						className="h-12 px-4 text-base"
						onClick={() => onOpenChange(false)}
					>
						{t("treatments.cancel")}
					</Button>
					<Button
						type="submit"
						disabled={isSubmitting}
						className={FOOTER_BUTTON}
					>
						{t("treatments.createTreatment")}
					</Button>
				</>
			}
		>
			<AddTreatmentDialogForm
				t={t}
				parcels={parcels}
				diseases={diseases}
				products={products}
				stageAtTreatment={stageState.stageAtTreatment}
				advisedDosePerProduct={advisedDosePerProduct}
				formData={formData}
				errors={errors}
				onAddParcel={addParcel}
				onRemoveParcel={removeParcel}
				onUpdateParcel={updateParcel}
				onAddProduct={addProduct}
				onRemoveProduct={removeProduct}
				onUpdateProduct={updateProduct}
				onAddDisease={addDisease}
				onRemoveDisease={removeDisease}
				onUpdateDisease={updateDisease}
				onWaterDoseChange={(value) =>
					setFormData((prev) => ({ ...prev, waterDose: value }))
				}
				onAppliedDateChange={(value) =>
					setFormData((prev) => ({ ...prev, appliedDate: value }))
				}
				stageField={
					<TreatmentStageField
						t={t}
						{...stageState}
						onChange={(stage) =>
							setFormData((prev) => ({ ...prev, phenologicalStage: stage }))
						}
					/>
				}
			/>
		</FormDialog>
	);
}
