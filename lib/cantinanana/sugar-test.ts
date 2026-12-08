import type { FermentationAddition, FermentationReading } from "@prisma/client";
import {
	type CheckedVat,
	getPlateauStart,
	getStatuses,
} from "./fermentation-curve";

// What the grower's sugar tests say. Near the end alcohol skews the hydrometer, so the Demeter
// rule on brought-in yeast and the end of the fermentation are checked with a test.

/** Brought-in yeast is within Demeter up to this much sugar (Demeter standard, §7.12). */
const DEMETER_YEAST_MAX_SUGAR_GL = 50;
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

/** Whether the sugar left is low enough for brought-in yeast under Demeter; null if unknown. */
export function isWithinDemeterSugar(vat: SugarTestedVat) {
	const test = getSugarTest(vat);
	if (test !== null && test.sugarGL <= DEMETER_YEAST_MAX_SUGAR_GL) {
		return true;
	}
	return test?.isCurrent ? false : null;
}

/** The one case where Demeter allows brought-in yeast, if it is certified organic. */
const canRestartWithinDemeter = (vat: SugarTestedVat, now: Date) =>
	getStatuses(vat, now).includes("STUCK") &&
	!isConfirmedDry(vat) &&
	isWithinDemeterSugar(vat) === true;

/**
 * Judged on the vat as it was when the yeast went in. What was measured later does not count:
 * yeast that worked ends the stop, and yeast added too early can be followed by one.
 */
export function isYeastWithinDemeter(
	vat: SugarTestedVat,
	{ organic, addedAt }: Pick<FermentationAddition, "organic" | "addedAt">,
) {
	const vatThen = {
		...vat,
		startObservedAt:
			vat.startObservedAt && vat.startObservedAt <= addedAt
				? vat.startObservedAt
				: null,
		readings: vat.readings.filter(({ measuredAt }) => measuredAt <= addedAt),
	};
	return organic === true && canRestartWithinDemeter(vatThen, addedAt);
}
