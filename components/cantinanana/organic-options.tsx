"use client";

import { useState } from "react";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useTranslations } from "@/contexts/translations-context";
import {
	hideOrganicOptions,
	showOrganicOptions,
} from "@/lib/cantinanana/actions-additions";
import { ADVICE_TEXT } from "./advice-notes";
import { useSave } from "./use-save";

/** Offers the options Demeter does not allow, behind a warning the grower has to accept. */
export function OrganicOptionsOffer({ vatId }: { vatId: string }) {
	const { options } = useTranslations().translations.cantinanana.advice;
	const [isOpen, setIsOpen] = useState(false);

	return (
		<div className="flex flex-col items-start gap-2 border-t pt-3">
			<p className={ADVICE_TEXT}>{options.available}</p>
			<AlertDialog open={isOpen} onOpenChange={setIsOpen}>
				<AlertDialogTrigger asChild>
					<Button variant="outline" className="h-11">
						{options.show}
					</Button>
				</AlertDialogTrigger>
				{/* Mounted while open, so the box is never ticked in advance. */}
				{isOpen && (
					<OptInWarning vatId={vatId} onClose={() => setIsOpen(false)} />
				)}
			</AlertDialog>
		</div>
	);
}

function OptInWarning({
	vatId,
	onClose,
}: {
	vatId: string;
	onClose: () => void;
}) {
	const { advice, form } = useTranslations().translations.cantinanana;
	const { options } = advice;
	const { save, isSaving } = useSave();
	const [hasUnderstood, setHasUnderstood] = useState(false);

	return (
		<AlertDialogContent>
			<AlertDialogHeader>
				<AlertDialogTitle>{options.warningTitle}</AlertDialogTitle>
				<AlertDialogDescription className="text-left text-base text-neutral-700">
					{options.warning}
				</AlertDialogDescription>
			</AlertDialogHeader>
			<label className="flex min-h-11 items-center gap-3 text-base font-medium">
				<Checkbox
					checked={hasUnderstood}
					onCheckedChange={(state) => setHasUnderstood(state === true)}
					className="size-6"
				/>
				{options.understand}
			</label>
			<AlertDialogFooter className="gap-2">
				<AlertDialogCancel className="mt-0 h-12 text-base">
					{form.cancel}
				</AlertDialogCancel>
				<Button
					disabled={!hasUnderstood || isSaving}
					className="h-12 text-base"
					onClick={() =>
						void save(() => showOrganicOptions(vatId), options.shown, onClose)
					}
				>
					{options.confirm}
				</Button>
			</AlertDialogFooter>
		</AlertDialogContent>
	);
}

export function HideOrganicOptions({ vatId }: { vatId: string }) {
	const { options } = useTranslations().translations.cantinanana.advice;
	const { save, isSaving } = useSave();

	return (
		<Button
			variant="link"
			disabled={isSaving}
			className="h-11 px-0 text-left whitespace-normal"
			onClick={() =>
				void save(
					() => hideOrganicOptions(vatId),
					options.hidden,
					() => {},
				)
			}
		>
			{options.hide}
		</Button>
	);
}
