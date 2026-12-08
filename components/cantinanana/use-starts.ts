"use client";

import type { Fermentation } from "@prisma/client";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { useToast } from "@/hooks/use-toast";
import {
	recordStart,
	removeStart,
} from "@/lib/cantinanana/actions-fermentations";

/** How long "Undo" stays. Later, the vat's page still corrects or removes the start. */
const UNDO_MS = 8000;
/** "Undo" takes the place of the button just tapped: a double tap must not press both. */
const DOUBLE_TAP_MS = 500;

/** What was just tapped, shown before the server answers and until "Undo" goes away. */
export interface StartChange {
	startObservedAt: Date | null;
	isSaving: boolean;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Records the start of vats in one tap, and undoes it. A failed save puts the vat back. */
export function useStarts() {
	const { translations } = useTranslations();
	const { toast } = useToast();
	const [changes, setChanges] = useState<ReadonlyMap<string, StartChange>>(
		new Map(),
	);

	const setChange = (vatId: string, change?: StartChange) =>
		setChanges((current) => {
			const next = new Map(current);
			if (change) {
				next.set(vatId, change);
			} else {
				next.delete(vatId);
			}
			return next;
		});

	const save = async (
		vatId: string,
		startObservedAt: Date | null,
		action: (vatId: string) => Promise<void>,
	) => {
		const previous = changes.get(vatId);
		if (previous?.isSaving) {
			return;
		}
		setChange(vatId, { startObservedAt, isSaving: true });
		let settled: StartChange | undefined = { startObservedAt, isSaving: false };
		try {
			await Promise.all([action(vatId), wait(DOUBLE_TAP_MS)]);
		} catch {
			settled = previous && { ...previous };
			toast({
				variant: "destructive",
				title: translations.cantinanana.form.saveFailed,
			});
		}
		setChange(vatId, settled);
		await wait(UNDO_MS);
		// Unless another tap has replaced it.
		setChanges((current) =>
			current.get(vatId) === settled
				? new Map([...current].filter(([id]) => id !== vatId))
				: current,
		);
	};

	return {
		getChange: (vatId: string) => changes.get(vatId),
		/** The vat as it is after the tap, even if the server has not answered yet. */
		withChange: <Vat extends Pick<Fermentation, "id" | "startObservedAt">>(
			vat: Vat,
		): Vat => {
			const change = changes.get(vat.id);
			return change ? { ...vat, startObservedAt: change.startObservedAt } : vat;
		},
		start: (vatId: string) => void save(vatId, new Date(), recordStart),
		undo: (vatId: string) => void save(vatId, null, removeStart),
	};
}
export type Starts = ReturnType<typeof useStarts>;
