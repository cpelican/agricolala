"use client";

import { CultureType } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { Button } from "@/components/ui/button";
import { FOOTER_BUTTON, FormDialog } from "@/components/ui/form-dialog";
import {
	ChoiceField,
	NumberField,
	TextField,
} from "@/components/ui/form-fields";
import { createParcel } from "@/lib/actions";
import { parseLitres } from "@/lib/parse-number";
import {
	type ParcelBoundary,
	computeParcelCentroid,
	formatParcelAreaHa,
} from "@/lib/parcel-geometry";

const NO_FIELDS: ReadonlySet<string> = new Set();
const MIN_ALTITUDE = -500;
const MAX_ALTITUDE = 9000;

/** Metres, where "1.200" and "1 200" mean twelve hundred; NaN for anything that is not one. */
function parseAltitude(text: string): number | undefined {
	const metres = parseLitres(text);
	return metres === undefined ||
		(metres >= MIN_ALTITUDE && metres <= MAX_ALTITUDE)
		? metres
		: Number.NaN;
}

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
	const [refused, setRefused] = useState(NO_FIELDS);
	const [name, setName] = useState("");
	const [type, setType] = useState<CultureType>(CultureType.VINEYARD);
	const [altitude, setAltitude] = useState("");
	const router = useRouter();
	const reasonId = useId();

	const accept = (field: string) =>
		setRefused((fields) =>
			fields.has(field)
				? new Set([...fields].filter((other) => other !== field))
				: fields,
		);

	const handleSubmit = async () => {
		const metres = parseAltitude(altitude);
		const nextRefused = new Set<string>();
		if (!name.trim()) {
			nextRefused.add("name");
		}
		if (Number.isNaN(metres)) {
			nextRefused.add("altitude");
		}
		if (nextRefused.size > 0) {
			setRefused(nextRefused);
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
			if (metres !== undefined) {
				formData.append("altitude", String(metres));
			}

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
			errors={refused}
			isSaving={loading}
			footer={
				<>
					{/* Add stays disabled until the parcel is drawn: say so beside it. */}
					{!boundary && (
						<p
							id={reasonId}
							className="m-0 mr-auto min-w-0 text-sm text-neutral-600"
						>
							{t("parcels.errors.minPoints")}
						</p>
					)}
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
						aria-describedby={boundary ? undefined : reasonId}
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
					accept("name");
				}}
				error={refused.has("name") && t("parcels.errors.nameRequired")}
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
				onChange={(next) => {
					setAltitude(next);
					accept("altitude");
				}}
				suffix="m"
				canBeNegative
				error={
					refused.has("altitude") &&
					t("parcels.errors.altitudeInvalid")
						.replace("{min}", String(MIN_ALTITUDE))
						.replace("{max}", String(MAX_ALTITUDE))
				}
			/>
		</FormDialog>
	);
}
