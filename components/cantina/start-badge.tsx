"use client";

import type { Fermentation } from "@prisma/client";
import { LoaderCircle, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationStatus } from "@/lib/cantina/fermentation-curve";
import { useKeepFocusInArea } from "@/lib/focus-area";
import { cn } from "@/lib/utils";
import { STATUS_STYLES } from "./status-chip";
import type { StartChange, Starts } from "./use-starts";

const getMessage = (
	change: StartChange | undefined,
	texts: Record<"saving" | "recorded", string>,
) => {
	if (change?.isSaving) {
		return texts.saving;
	}
	return change?.startObservedAt ? texts.recorded : "";
};

/**
 * The status of the start, with what can be done about it: "Mark as started", then "Undo"
 * for a few seconds. One button all along, never `disabled`, so that it keeps the
 * keyboard's focus.
 */
export function StartBadge({
	vat,
	status,
	starts,
}: {
	vat: Pick<Fermentation, "id" | "name">;
	status: FermentationStatus;
	starts: Starts;
}) {
	const { start: texts, statuses } = useTranslations().translations.cantina;
	const change = starts.getChange(vat.id);
	const canUndo = Boolean(change?.startObservedAt);
	const { Icon, color } = STATUS_STYLES[status];
	const UndoIcon = change?.isSaving ? LoaderCircle : Undo2;
	// "Undo" goes away after a few seconds, maybe while it has focus.
	const buttonRef = useKeepFocusInArea<HTMLButtonElement>();

	return (
		<div
			className={cn(
				"flex min-h-11 w-fit max-w-full rounded-full border text-sm leading-5 font-medium select-none",
				color,
			)}
		>
			<span className="flex items-center gap-1.5 py-1 pr-2.5 pl-3">
				<Icon aria-hidden="true" className="size-4 flex-none" />
				{statuses[status].label}
			</span>
			<Button
				ref={buttonRef}
				variant="ghost"
				aria-disabled={change?.isSaving}
				onClick={() => (canUndo ? starts.undo : starts.start)(vat.id)}
				className="h-auto gap-1.5 rounded-l-none rounded-r-full border-l border-inherit bg-card py-1 pr-3.5 pl-2.5 whitespace-normal text-primary-700 hover:bg-primary-50 hover:text-primary-700 aria-disabled:text-primary-700/60"
			>
				{canUndo && (
					<UndoIcon
						aria-hidden="true"
						className={cn(change?.isSaving && "motion-safe:animate-spin")}
					/>
				)}
				{canUndo ? texts.undo : texts.record}
				<span className="sr-only">: {vat.name}</span>
			</Button>
			<p role="status" className="sr-only">
				{getMessage(change, texts)}
			</p>
		</div>
	);
}
