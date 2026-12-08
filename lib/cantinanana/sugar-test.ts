import type { FermentationReading } from "@prisma/client";
import { type CheckedVat, getPlateauStart } from "./fermentation-curve";

// What the grower's sugar tests say. Near the end alcohol skews the hydrometer, so a test
// confirms the end of the fermentation.

/** Below this, in g/L, a sugar test confirms the end of the fermentation (BNIC 2024). */
export const DRY_BELOW_SUGAR_GL = 2;

export type SugarTestedVat = Omit<CheckedVat, "readings"> & {
	/** Newest first, as the queries return them. */
	readings: (CheckedVat["readings"][number] &
		Pick<FermentationReading, "sugarGL">)[];
};

/**
 * The sugar left according to the last test, in g/L. Once the must weight has dropped further,
 * the test only says that no more than this is left.
 */
export function getSugarTest(vat: SugarTestedVat) {
	const test = vat.readings.find(({ sugarGL }) => sugarGL !== null);
	const plateauStart = getPlateauStart(vat);
	if (!test || test.sugarGL === null) {
		return null;
	}
	return {
		sugarGL: test.sugarGL,
		isCurrent: plateauStart === null || test.measuredAt >= plateauStart,
	};
}

/** A sugar test shows that the fermentation is over, whatever the hydrometer says. */
export function isConfirmedDry(vat: SugarTestedVat) {
	const test = getSugarTest(vat);
	return test !== null && test.sugarGL < DRY_BELOW_SUGAR_GL;
}
