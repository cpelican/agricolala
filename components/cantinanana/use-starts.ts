"use client";

import type { Fermentation } from "@prisma/client";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { useToast } from "@/hooks/use-toast";
import {
	recordStart,
	removeStart,
	type RecordStartResult,
} from "@/lib/cantinanana/actions-fermentations";
import {
	type FermentationStatus,
	isWaitingToStart,
} from "@/lib/cantinanana/fermentation-curve";

/** How long "Undo" stays. Later, the vat's page still corrects or removes the start. */
const UNDO_MS = 8000;
/** "Undo" takes the place of the button just tapped: a double tap must not press both. */
const DOUBLE_TAP_MS = 500;

/** What was just tapped, shown before the server answers and until "Undo" goes away. */
export interface StartChange {
	startObservedAt: Date | null;
	isSaving: boolean;
}

type StartAction = (
	vatId: string,
	expected: Date | null,
) => Promise<RecordStartResult | null>;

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
		action: StartAction,
	) => {
		const previous = changes.get(vatId);
		if (previous?.isSaving) {
			return;
		}
		setChange(vatId, { startObservedAt, isSaving: true });
		let settled: StartChange | undefined = { startObservedAt, isSaving: false };
		try {
			const [result] = await Promise.all([
				action(vatId, previous?.startObservedAt ?? null),
				wait(DOUBLE_TAP_MS),
			]);
			if (result !== null) {
				// Only a tap that wrote the start can take it back. A start recorded by
				// another tap, tab or device shows the server's moment with no Undo.
				settled = result.created
					? { startObservedAt: result.startObservedAt, isSaving: false }
					: undefined;
			}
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
		/**
		 * The status that shows with the start button, or with "Undo", apart from the others:
		 * it always comes first, so that the button does not move under the finger.
		 */
		splitStatuses: (vatId: string, statuses: FermentationStatus[]) => {
			const startStatus = statuses.find(
				(status) =>
					isWaitingToStart([status]) ||
					(status === "FERMENTING" && changes.has(vatId)),
			);
			return {
				startStatus,
				otherStatuses: statuses.filter((status) => status !== startStatus),
			};
		},
		start: (vatId: string) => void save(vatId, new Date(), recordStart),
		undo: (vatId: string) =>
			void save(vatId, null, async (id, expected) => {
				await removeStart(id, expected ?? undefined);
				return null;
			}),
	};
}
export type Starts = ReturnType<typeof useStarts>;
