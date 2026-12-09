"use client";

import {
	ProductDoseUnit,
	type Disease,
	type PhenologicalStage,
} from "@prisma/client";
import type React from "react";

import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import type {
	ParcelWithTreatments,
	getCachedProducts,
} from "@/lib/data-fetcher";
import { formatParcelAreaDisplay } from "@/lib/parcel-geometry";
import { isProductAllowedAtStage } from "@/lib/treatment-suggestions";
import {
	AppliedDateField,
	DecimalField,
	DoseUnitPicker,
	PickList,
	RemoveButton,
} from "./treatment-form-fields";

export interface AddTreatmentDialogFormData {
	/** Null while the date field is empty or not a full date. */
	appliedDate: Date | null;
	diseases: { diseaseId: string }[];
	productApplications: {
		productId: string;
		dose: number;
		doseUnit: ProductDoseUnit;
	}[];
	waterDose: number;
	parcelIds: string[];
	// Only a stage the grower tapped; unset means no observation is saved.
	phenologicalStage?: PhenologicalStage | null;
}

export interface AddTreatmentDialogFormErrors {
	appliedDate: string[];
	parcelIds: string[];
	diseases: string[];
	productApplications: string[];
	waterDose: string[];
}

interface AddTreatmentDialogFormProps {
	t: (key: string) => string;
	parcels?: ParcelWithTreatments[];
	diseases: Pick<Disease, "id" | "name">[];
	products: Awaited<ReturnType<typeof getCachedProducts>>;
	// Stage the bee rules go by; flowering flags restricted products.
	stageAtTreatment: PhenologicalStage | null;
	advisedDosePerProduct: Record<string, number>;
	formData: AddTreatmentDialogFormData;
	errors: AddTreatmentDialogFormErrors;
	onAddParcel: () => void;
	onRemoveParcel: (index: number) => void;
	onUpdateParcel: (index: number, parcelId: string) => void;
	onAddProduct: () => void;
	onRemoveProduct: (index: number) => void;
	onUpdateProduct: (
		index: number,
		field: "productId" | "dose" | "doseUnit",
		value: string | number,
	) => void;
	onAddDisease: () => void;
	onRemoveDisease: (index: number) => void;
	onUpdateDisease: (index: number, diseaseId: string) => void;
	onWaterDoseChange: (value: number) => void;
	onAppliedDateChange: (value: Date | null) => void;
	// "How do your vines look?" block, shown right after the date.
	stageField: React.ReactNode;
}

const doseUnits = Object.values(ProductDoseUnit);
const doseUnitsSet = new Set(doseUnits);

export function isProductDoseUnit(value: unknown): value is ProductDoseUnit {
	return (
		value != null &&
		typeof value === "string" &&
		doseUnitsSet.has(value as ProductDoseUnit)
	);
}

const SELECT_TRIGGER =
	"h-13 min-w-0 flex-1 text-base aria-invalid:border-destructive";

/** The fields of a new treatment. Mount it while the form is open. */
export function AddTreatmentDialogForm({
	t,
	parcels,
	diseases,
	products,
	stageAtTreatment,
	advisedDosePerProduct,
	formData,
	errors,
	onAddParcel,
	onRemoveParcel,
	onUpdateParcel,
	onAddProduct,
	onRemoveProduct,
	onUpdateProduct,
	onAddDisease,
	onRemoveDisease,
	onUpdateDisease,
	onWaterDoseChange,
	onAppliedDateChange,
	stageField,
}: AddTreatmentDialogFormProps) {
	const isRestrictedNow = (productId: string) => {
		const product = products.find((p) => p.id === productId);
		return !!product && !isProductAllowedAtStage(product, stageAtTreatment);
	};

	return (
		<>
			<AppliedDateField
				t={t}
				value={formData.appliedDate}
				onChange={onAppliedDateChange}
				errors={errors.appliedDate}
			/>

			{stageField}

			{!!parcels?.length && (
				<PickList
					label={t("treatments.parcels")}
					addLabel={t("treatments.addParcel")}
					onAdd={onAddParcel}
					errors={errors.parcelIds}
				>
					{(firstRow) =>
						formData.parcelIds.map((pId, index) => (
							<div key={index} className="flex items-center gap-1">
								<Select
									value={pId}
									onValueChange={(value) => onUpdateParcel(index, value)}
								>
									<SelectTrigger
										className={SELECT_TRIGGER}
										{...(index === 0 ? firstRow : {})}
									>
										<SelectValue placeholder={t("treatments.selectParcel")} />
									</SelectTrigger>
									<SelectContent>
										{parcels.map((parcel) => (
											<SelectItem key={parcel.id} value={parcel.id}>
												{parcel.name} ({formatParcelAreaDisplay(parcel)})
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{formData.parcelIds.length > 1 && (
									<RemoveButton
										label={t("treatments.remove")}
										onClick={() => onRemoveParcel(index)}
									/>
								)}
							</div>
						))
					}
				</PickList>
			)}

			<PickList
				label={t("treatments.products")}
				addLabel={t("treatments.addProduct")}
				onAdd={onAddProduct}
				errors={errors.productApplications}
			>
				{(firstRow) =>
					formData.productApplications.map((product, index) => (
						<div key={index} className="flex flex-col gap-2">
							<div className="flex items-center gap-1">
								<Select
									value={product.productId}
									onValueChange={(value) =>
										onUpdateProduct(index, "productId", value)
									}
								>
									<SelectTrigger
										className={SELECT_TRIGGER}
										{...(index === 0 ? firstRow : {})}
									>
										<SelectValue placeholder={t("treatments.selectProduct")} />
									</SelectTrigger>
									<SelectContent>
										{products.map((p) => (
											<SelectItem key={p.id} value={p.id}>
												{p.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{index > 0 && (
									<RemoveButton
										label={t("treatments.remove")}
										onClick={() => onRemoveProduct(index)}
									/>
								)}
							</div>
							<DecimalField
								label={t("treatments.dose")}
								enterKeyHint="next"
								value={product.dose}
								onChange={(dose) => onUpdateProduct(index, "dose", dose)}
								suffix={
									<DoseUnitPicker
										t={t}
										value={product.doseUnit}
										onChange={(unit) =>
											onUpdateProduct(index, "doseUnit", unit)
										}
									/>
								}
							/>
							{advisedDosePerProduct[product.productId] &&
							advisedDosePerProduct[product.productId] < product.dose ? (
								<p className="m-0 text-sm text-warning">
									{t("treatments.warnings.doseAdvice").replace(
										"{dose}",
										String(
											Math.round(advisedDosePerProduct[product.productId]),
										),
									)}
								</p>
							) : null}
							{isRestrictedNow(product.productId) ? (
								<p className="m-0 text-sm text-warning">
									{t("phenology.restrictedAtFlowering")}
								</p>
							) : null}
						</div>
					))
				}
			</PickList>

			<PickList
				label={t("treatments.diseases")}
				hint={t("treatments.diseasesFromProductsHint")}
				addLabel={t("treatments.addDisease")}
				onAdd={onAddDisease}
				errors={errors.diseases}
			>
				{(firstRow) =>
					formData.diseases.map((disease, index) => (
						<div key={index} className="flex items-center gap-1">
							<Select
								value={disease.diseaseId}
								onValueChange={(value) => onUpdateDisease(index, value)}
							>
								<SelectTrigger
									className={SELECT_TRIGGER}
									{...(index === 0 ? firstRow : {})}
								>
									<SelectValue placeholder={t("treatments.selectDisease")} />
								</SelectTrigger>
								<SelectContent>
									{diseases
										.filter(
											(d) =>
												d.id === disease.diseaseId ||
												!formData.diseases.some(
													(fd, i) => i !== index && fd.diseaseId === d.id,
												),
										)
										.map((d) => (
											<SelectItem key={d.id} value={d.id}>
												{d.name}
											</SelectItem>
										))}
								</SelectContent>
							</Select>
							{index > 0 && (
								<RemoveButton
									label={t("treatments.remove")}
									onClick={() => onRemoveDisease(index)}
								/>
							)}
						</div>
					))
				}
			</PickList>

			<DecimalField
				label={t("treatments.waterDose")}
				enterKeyHint="done"
				value={formData.waterDose}
				onChange={onWaterDoseChange}
				suffix="L"
				error={errors.waterDose[0]}
			/>
		</>
	);
}
