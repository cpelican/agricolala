"use client";

import { CultureType } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { Button } from "@/components/ui/button";
import { FOOTER_BUTTON, FormDialog } from "@/components/ui/form-dialog";
import {
	ChoiceField,
	NumberField,
	TextField,
} from "@/components/ui/form-fields";
import { createParcel } from "@/lib/actions";
import {
	type ParcelBoundary,
	computeParcelCentroid,
	formatParcelAreaHa,
} from "@/lib/parcel-geometry";

const NAME_MISSING: ReadonlySet<string> = new Set(["name"]);

interface AddParcelDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	boundary?: ParcelBoundary | null;
	previewAreaM2?: number;
}

export function AddParcelDialog({ open, ...props }: AddParcelDialogProps) {
	// Mounted only while open, so each parcel starts from an empty form.
	return open ? <AddParcelForm {...props} /> : null;
}

function ParcelAreaSummary({
	areaM2,
	boundary,
}: {
	areaM2: number;
	boundary?: ParcelBoundary | null;
}) {
	const { t } = useTranslations();
	const centroid =
		boundary && boundary.length >= 3 ? computeParcelCentroid(boundary) : null;

	return (
		<div className="rounded-md bg-muted p-3 text-sm">
			<p className="m-0 font-semibold">{t("parcels.calculatedArea")}</p>
			<p className="m-0">
				{formatParcelAreaHa(areaM2)} ha ({Math.round(areaM2)} m²)
			</p>
			{centroid && (
				<p className="m-0 mt-1 text-neutral-600">
					{t("parcels.latitude")} {centroid.lat.toFixed(6)} ·{" "}
					{t("parcels.longitude")} {centroid.lng.toFixed(6)}
				</p>
			)}
		</div>
	);
}

function AddParcelForm({
	onOpenChange,
	boundary,
	previewAreaM2,
}: Omit<AddParcelDialogProps, "open">) {
	const { t } = useTranslations();
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [isNameMissing, setIsNameMissing] = useState(false);
	const [name, setName] = useState("");
	const [type, setType] = useState<CultureType>(CultureType.VINEYARD);
	const [altitude, setAltitude] = useState("");
	const router = useRouter();

	const handleSubmit = async () => {
		if (!name.trim()) {
			setIsNameMissing(true);
			return;
		}
		if (!boundary || boundary.length < 3) {
			setError(t("parcels.errors.minPoints"));
			return;
		}

		setLoading(true);
		setError(null);

		try {
			const formData = new FormData();
			formData.append("name", name);
			formData.append("type", type);
			formData.append("boundary", JSON.stringify(boundary));
			formData.append("altitude", altitude.trim().replace(",", "."));

			await createParcel(formData);

			onOpenChange(false);
			router.refresh();
		} catch (error) {
			console.error("Error adding parcel");
			setError(
				error instanceof Error
					? error.message
					: t("parcels.errors.createFailed"),
			);
		} finally {
			setLoading(false);
		}
	};

	return (
		<FormDialog
			title={t("parcels.addNewParcel")}
			description={t("parcels.addNewParcelDescription")}
			onClose={() => onOpenChange(false)}
			onSubmit={() => void handleSubmit()}
			errors={isNameMissing ? NAME_MISSING : undefined}
			isSaving={loading}
			footer={
				<>
					<Button
						type="button"
						variant="outline"
						className="h-12 px-4 text-base"
						disabled={loading}
						onClick={() => onOpenChange(false)}
					>
						{t("parcels.cancel")}
					</Button>
					<Button
						type="submit"
						disabled={loading || !boundary}
						className={FOOTER_BUTTON}
					>
						{loading ? t("parcels.adding") : t("parcels.addParcelButton")}
					</Button>
				</>
			}
		>
			{error && (
				<p
					role="alert"
					className="m-0 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
				>
					{error}
				</p>
			)}

			{previewAreaM2 != null && (
				<ParcelAreaSummary areaM2={previewAreaM2} boundary={boundary} />
			)}

			<TextField
				label={t("parcels.parcelName")}
				placeholder={t("parcels.parcelNamePlaceholder")}
				value={name}
				onChange={(next) => {
					setName(next);
					setIsNameMissing(false);
				}}
				error={isNameMissing && t("parcels.errors.nameRequired")}
			/>

			<ChoiceField
				label={t("parcels.cultureType")}
				className="grid-cols-2"
				choices={[
					{ value: CultureType.VINEYARD, label: t("parcels.wineyard") },
					{ value: CultureType.PEACHES, label: t("parcels.peaches") },
				]}
				value={type}
				onChange={(next) => next && setType(next)}
			/>

			<NumberField
				label={t("parcels.altitude")}
				isOptional
				value={altitude}
				onChange={setAltitude}
				suffix="m"
			/>
		</FormDialog>
	);
}
