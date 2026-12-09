"use client";

import { startOfDay } from "date-fns";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import {
	removeStart,
	updateStart,
} from "@/lib/cantinanana/actions-fermentations";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { startSchema } from "@/lib/cantinanana/fermentation-schemas";
import { getErrorText, getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { EntryDialog } from "./entry-dialog";
import { TextField } from "@/components/ui/form-fields";
import { useLocalDateFormat } from "./local-date";
import { EditButton } from "./readings-section";
import { useMomentField } from "./use-moment-field";

type StartedVat = Pick<
	FermentationDetail,
	"id" | "filledAt" | "startObservedAt"
>;

/** When the grower saw the fermentation start, if they recorded it, and a way to correct it. */
export function StartDate({ vat }: { vat: StartedVat }) {
	const { start: texts } = useTranslations().translations.cantinanana;
	const { formatDateTime } = useLocalDateFormat();
	const [isOpen, setIsOpen] = useState(false);

	return (
		<div className="flex items-center gap-1 text-sm leading-5 text-neutral-700">
			<span>
				{texts.startedAt}:{" "}
				<span className="font-semibold">
					{vat.startObservedAt
						? formatDateTime(vat.startObservedAt)
						: texts.notRecorded}
				</span>
			</span>
			<EditButton label={texts.edit} onClick={() => setIsOpen(true)} />
			{isOpen && <StartDialog vat={vat} onClose={() => setIsOpen(false)} />}
		</div>
	);
}

function StartDialog({
	vat: { id, filledAt, startObservedAt },
	onClose,
}: {
	vat: StartedVat;
	onClose: () => void;
}) {
	const texts = useTranslations().translations.cantinanana;
	const [errors, setErrors] = useState<ReadonlySet<string>>(new Set());
	const { getMoment, ...momentField } = useMomentField(
		startObservedAt ?? undefined,
		() => setErrors(new Set()),
	);

	const getSave = () => {
		const result = startSchema(startOfDay(filledAt)).safeParse({
			startObservedAt: getMoment(),
		});
		if (!result.success) {
			setErrors(getIssuePaths(result.error));
			return null;
		}
		return () => updateStart(id, result.data);
	};

	return (
		<EntryDialog
			texts={texts.start}
			errors={errors}
			getSave={getSave}
			remove={startObservedAt ? () => removeStart(id) : undefined}
			onClose={onClose}
		>
			<TextField
				{...momentField}
				type="datetime-local"
				label={texts.form.when}
				error={getErrorText(errors, {
					startObservedAt: texts.errors.date,
					"startObservedAt.beforeFilling": texts.errors.beforeFilling,
				})}
			/>
		</EntryDialog>
	);
}
