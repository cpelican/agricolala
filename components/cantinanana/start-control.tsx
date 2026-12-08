"use client";

import type { Fermentation } from "@prisma/client";
import { Play, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/contexts/translations-context";
import { cn } from "@/lib/utils";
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
 * "It has started", then "Undo" for a few seconds. One button all along, never `disabled`,
 * so that it keeps the keyboard's focus.
 */
export function StartControl({
	vat,
	starts,
}: {
	vat: Pick<Fermentation, "id" | "name">;
	starts: Starts;
}) {
	const { start: texts } = useTranslations().translations.cantinanana;
	const change = starts.getChange(vat.id);
	const message = getMessage(change, texts);
	const canUndo = Boolean(change?.startObservedAt);
	const Icon = canUndo ? Undo2 : Play;

	return (
		<div className={cn("flex items-center", message && "gap-3")}>
			<p
				role="status"
				className={cn(
					"m-0 text-sm leading-5 text-neutral-700 select-none",
					message && "flex-1",
				)}
			>
				{message}
			</p>
			<Button
				variant={canUndo ? "outline" : "default"}
				aria-disabled={change?.isSaving}
				onClick={() => (canUndo ? starts.undo : starts.start)(vat.id)}
				className={cn(
					"h-12 px-5 text-base aria-disabled:opacity-50",
					!message && "flex-1 sm:flex-none",
				)}
			>
				<Icon aria-hidden="true" />
				{canUndo ? texts.undo : texts.record}
				<span className="sr-only">: {vat.name}</span>
			</Button>
		</div>
	);
}
