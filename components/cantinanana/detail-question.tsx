"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/contexts/translations-context";
import { updateVatDetails } from "@/lib/cantinanana/actions-fermentations";
import {
	vatDetailsSchema,
	type VatDetailsInput,
} from "@/lib/cantinanana/fermentation-schemas";
import { parseLitres } from "@/lib/cantinanana/parse-number";
import {
	GrapeHealthField,
	TemperatureControlField,
	VolumeField,
} from "./detail-fields";
import { useSave } from "./use-save";

// A missing detail, asked where an advice needs it. A choice is saved as soon as it is tapped;
// "About this vat" corrects it.

function useSaveDetail(vatId: string) {
	const { details } = useTranslations().translations.cantinanana;
	const { save, isSaving } = useSave();
	return {
		isSaving,
		saveDetail: (detail: VatDetailsInput) =>
			void save(
				() => updateVatDetails(vatId, detail),
				details.saved,
				() => {},
			),
	};
}

const QUESTION = "rounded-md bg-muted p-3";

export function VolumeQuestion({ vatId }: { vatId: string }) {
	const { form } = useTranslations().translations.cantinanana;
	const { saveDetail, isSaving } = useSaveDetail(vatId);
	const [volume, setVolume] = useState("");
	const [hasError, setHasError] = useState(false);

	const submit = () => {
		const volumeL = parseLitres(volume);
		const isValid =
			volumeL !== undefined && vatDetailsSchema.safeParse({ volumeL }).success;
		setHasError(!isValid);
		if (isValid) {
			saveDetail({ volumeL });
		}
	};

	return (
		<form
			noValidate
			className={`${QUESTION} flex flex-col gap-2`}
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<VolumeField
				value={volume}
				onChange={(typed) => {
					setHasError(false);
					setVolume(typed);
				}}
				hasError={hasError}
			/>
			<Button
				type="submit"
				variant="outline"
				disabled={isSaving}
				className="h-11 self-start"
			>
				{form.save}
			</Button>
		</form>
	);
}

export function GrapeHealthQuestion({ vatId }: { vatId: string }) {
	const { saveDetail } = useSaveDetail(vatId);
	return (
		<div className={QUESTION}>
			<GrapeHealthField
				value={null}
				onChange={(grapeHealth) => saveDetail({ grapeHealth })}
			/>
		</div>
	);
}

export function TemperatureControlQuestion({ vatId }: { vatId: string }) {
	const { saveDetail } = useSaveDetail(vatId);
	return (
		<div className={QUESTION}>
			<TemperatureControlField
				value={null}
				onChange={(temperatureControl) => saveDetail({ temperatureControl })}
			/>
		</div>
	);
}
