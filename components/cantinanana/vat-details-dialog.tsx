"use client";

import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { updateVatDetails } from "@/lib/cantinanana/actions-fermentations";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { vatDetailsSchema } from "@/lib/cantinanana/fermentation-schemas";
import { toNumberInput } from "@/lib/cantinanana/format";
import { getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { parseLitres } from "@/lib/parse-number";
import {
	GrapeHealthField,
	TemperatureControlField,
	VolumeField,
} from "./detail-fields";
import { EditDialogFooter } from "./edit-dialog-footer";
import { FormDialog } from "@/components/ui/form-dialog";
import { EditButton } from "./readings-section";
import { useSave } from "./use-save";

type DetailedVat = Pick<
	FermentationDetail,
	"id" | "volumeL" | "grapeHealth" | "temperatureControl"
>;

/** Corrects the answers the advice uses. */
export function EditVatDetails({ vat }: { vat: DetailedVat }) {
	const { details } = useTranslations().translations.cantinanana;
	const [isOpen, setIsOpen] = useState(false);
	return (
		<>
			<EditButton label={details.edit} onClick={() => setIsOpen(true)} />
			{isOpen && (
				<VatDetailsDialog vat={vat} onClose={() => setIsOpen(false)} />
			)}
		</>
	);
}

function VatDetailsDialog({
	vat,
	onClose,
}: {
	vat: DetailedVat;
	onClose: () => void;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana.details;
	const { save, isSaving } = useSave();
	const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());
	const [volume, setVolume] = useState(() =>
		toNumberInput(vat.volumeL, locale),
	);
	const [grapeHealth, setGrapeHealth] = useState(vat.grapeHealth);
	const [temperatureControl, setTemperatureControl] = useState(
		vat.temperatureControl,
	);

	const submit = () => {
		// null, not undefined: an answer emptied here is erased.
		const result = vatDetailsSchema.safeParse({
			volumeL: parseLitres(volume) ?? null,
			grapeHealth,
			temperatureControl,
		});
		if (!result.success) {
			setErrors(getIssuePaths(result.error));
			return;
		}
		void save(
			() => updateVatDetails(vat.id, result.data),
			texts.saved,
			onClose,
		);
	};

	return (
		<FormDialog
			title={texts.title}
			description={texts.description}
			onClose={onClose}
			onSubmit={submit}
			errors={errors}
			isSaving={isSaving}
			footer={<EditDialogFooter isSaving={isSaving} onCancel={onClose} />}
		>
			<VolumeField
				value={volume}
				onChange={(typed) => {
					setErrors(new Set());
					setVolume(typed);
				}}
				hasError={errors.has("volumeL")}
			/>
			<GrapeHealthField value={grapeHealth} onChange={setGrapeHealth} />
			<TemperatureControlField
				value={temperatureControl}
				onChange={setTemperatureControl}
			/>
		</FormDialog>
	);
}
