import type { PhenologyObservation } from "@prisma/client";
import { addDays } from "date-fns";

// When to prepare a pied de cuve (see design-docs/fermentation.md, "Pied de cuve").

/** Harvest is about this long after flowering (product owner; 90 to 100 days for the IFV). */
export const DAYS_FROM_FLOWERING_TO_HARVEST = 100;
/** Time to pick the starter up to a week early, and some margin (proposal). */
const REMIND_DAYS_BEFORE = 14;

/**
 * The estimated harvest, while it is time to think about a pied de cuve: from two weeks
 * before it until that day. Null the rest of the year, or when no flowering was recorded.
 */
export function getPiedDeCuveReminder(
	firstFlowering: Pick<PhenologyObservation, "observedAt"> | null,
	now: Date,
) {
	if (!firstFlowering) {
		return null;
	}
	const harvestOn = addDays(
		firstFlowering.observedAt,
		DAYS_FROM_FLOWERING_TO_HARVEST,
	);
	const isDue = now >= addDays(harvestOn, -REMIND_DAYS_BEFORE);
	return isDue && now <= harvestOn ? { harvestOn } : null;
}
