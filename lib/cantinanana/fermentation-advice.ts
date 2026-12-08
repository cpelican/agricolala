import {
	type Fermentation,
	type FermentationAddition,
	FermentationAdditionKind,
	FermentationStandard,
	TemperatureControl,
} from "@prisma/client";
import {
	ADVICE_LEVELS,
	ADVISED_ADDITIONS,
	type AdviceId,
} from "./advice-levels";
import type { Dose } from "./dose";
import {
	type FermentationStatus,
	getLittleSugarAt,
	getProgress,
	getStatuses,
	isWaitingToStart,
} from "./fermentation-curve";
import { getSo2Budget } from "./fermentation-so2";
import {
	DRY_BELOW_SUGAR_GL,
	getSugarTest,
	isConfirmedDry,
	isWithinDemeterSugar,
	type SugarTestedVat,
} from "./sugar-test";

// What a grower can consider doing now (see design-docs/fermentation.md, "Spontaneous first:
// the advice ladder"). Every advice has a level: biodynamic first, organic only when the vat is
// in trouble and, on a biodynamic vat, only once the grower has asked to see it.
// Thresholds without a source are proposals, to tune on real curves.

const HOUR_MS = 60 * 60 * 1000;

/** Oxygen helps once about this much sugar is gone, in g/L (OIV Code, II.2.1.1). */
const AERATION_FROM_SUGAR_GL = 50;
/** Past this share of the fermentation, it is late to aerate (proposal). */
const AERATION_BELOW_SHARE = 1 / 2;
/** Nutrition and hulls: at a third of the fermentation (Osborne 2018; Lallemand). */
const HULLS_FROM_SHARE = 1 / 3;
/**
 * Yeast hulls in g/hL. 40 is also the EU limit (Lallemand, AEB and Enartis data sheets);
 * López et al. (2000) used 20 on spontaneous fermentations.
 */
export const HULLS_DOSE: Dose = { min: 20, max: 40 };
/** Most fresh lees in the EU organic rules, in % of the vat's volume (Ceres 2022). */
export const FRESH_LEES_MAX_PERCENT = 5;
/**
 * An older reading no longer says how the vat is going now: the app asks for a new one
 * instead of advising on it. Twice the day BNIC gives as the longest gap (proposal).
 */
const STALE_HOURS = 48;
/** How long a yeast just added has to work before the next advice to restart (proposal). */
const RESTART_HOURS = 48;

const { ORGANIC } = FermentationStandard;

export interface Advice {
	id: AdviceId;
	level: FermentationStandard;
}

export type AdvisedVat = SugarTestedVat &
	Pick<Fermentation, "standard" | "optedInAt" | "temperatureControl"> & {
		additions: Pick<
			FermentationAddition,
			"kind" | "addedAt" | "dose" | "adviceLevel"
		>[];
	};

export type FermentationPhase = "BEFORE" | "DURING" | "FINISHED";

function getPhase(
	vat: SugarTestedVat,
	statuses: FermentationStatus[],
): FermentationPhase {
	if (isConfirmedDry(vat)) {
		return "FINISHED";
	}
	if (isWaitingToStart(statuses)) {
		return "BEFORE";
	}
	// A plateau that looks like the end, but a test taken since still finds sugar.
	const isFinished =
		statuses.includes("FINISHED") && !getSugarTest(vat)?.isCurrent;
	return isFinished ? "FINISHED" : "DURING";
}

interface Situation {
	vat: AdvisedVat;
	statuses: FermentationStatus[];
	now: Date;
}

const isOlderThan = (hours: number, date: Date, now: Date) =>
	now.getTime() - date.getTime() >= hours * HOUR_MS;

/** No such measure in the last two days. */
function isStale(
	{ vat, now }: Situation,
	measure: "mustWeight" | "temperatureC",
) {
	const last = vat.readings.find((reading) => reading[measure] !== null);
	return !last || isOlderThan(STALE_HOURS, last.measuredAt, now);
}

const hasAddition = (
	{ additions }: AdvisedVat,
	kind: FermentationAdditionKind,
	since?: Date | null,
) =>
	additions.some(
		(addition) =>
			addition.kind === kind && (!since || addition.addedAt >= since),
	);

/** Yeast or lees just went in: wait and see before suggesting another way to restart. */
const isRestarting = ({ vat, now }: Situation) =>
	vat.additions.some(
		({ kind, addedAt, adviceLevel }) =>
			(kind === FermentationAdditionKind.YEAST ||
				(kind === ADVISED_ADDITIONS.FRESH_LEES.kind &&
					adviceLevel === ORGANIC)) &&
			!isOlderThan(RESTART_HOURS, addedAt, now),
	);

const CAN_COOL: (TemperatureControl | null)[] = [
	null,
	TemperatureControl.COOLING,
	TemperatureControl.BOTH,
];
const CAN_HEAT: (TemperatureControl | null)[] = [
	null,
	TemperatureControl.HEATING,
	TemperatureControl.BOTH,
];

/** Only what the grower can do with this vat. When they have not said, the page asks. */
function adviseTemperature(situation: Situation): AdviceId[] {
	const { vat, statuses } = situation;
	const isHot =
		statuses.includes("FAR_TOO_HOT") || statuses.includes("TOO_HOT");
	const canCool = isHot && CAN_COOL.includes(vat.temperatureControl);
	const canHeat =
		statuses.includes("TOO_COLD") && CAN_HEAT.includes(vat.temperatureControl);
	if (!canCool && !canHeat) {
		return [];
	}
	if (isStale(situation, "temperatureC")) {
		return ["NEW_TEMPERATURE"];
	}
	return [canCool ? "COOL" : "HEAT"];
}

/** The last must weight is too old to say more: asks for one, with the temperature. */
const adviseNewReading = (situation: Situation): AdviceId[] => [
	...adviseTemperature(situation).filter((id) => id !== "NEW_TEMPERATURE"),
	"NEW_MUST_WEIGHT",
];

function adviseBefore(situation: Situation): AdviceId[] {
	const { vat, statuses } = situation;
	const readings =
		statuses.includes("NOT_STARTED") && isStale(situation, "mustWeight")
			? adviseNewReading(situation)
			: adviseTemperature(situation);
	return hasAddition(vat, FermentationAdditionKind.INERT_GAS)
		? readings
		: [...readings, "CRUSH_ARGON"];
}

/** Aeration and yeast hulls, in one card when both are due. */
function adviseYeastHelp({ vat, statuses }: Situation): AdviceId[] {
	const { share, sugarGL } = getProgress(vat) ?? { share: 0, sugarGL: 0 };
	const isInTrouble =
		statuses.includes("SLOWING") || statuses.includes("STUCK");
	const needsAeration =
		sugarGL >= AERATION_FROM_SUGAR_GL &&
		share < AERATION_BELOW_SHARE &&
		!hasAddition(vat, FermentationAdditionKind.AERATION);
	const needsHulls =
		(isInTrouble || share >= HULLS_FROM_SHARE) &&
		!hasAddition(vat, FermentationAdditionKind.YEAST_HULLS);

	if (needsAeration && needsHulls) {
		return ["AERATION_AND_HULLS"];
	}
	if (needsAeration) {
		return ["AERATION"];
	}
	return needsHulls ? ["YEAST_HULLS"] : [];
}

function adviseStuck(situation: Situation): AdviceId[] {
	if (!situation.statuses.includes("STUCK") || isRestarting(situation)) {
		return [];
	}
	switch (isWithinDemeterSugar(situation.vat)) {
		case null:
			return ["SUGAR_TEST"];
		case true:
			return ["RESTART_YEAST"];
		case false:
			return [];
	}
}

function adviseDuring(situation: Situation): AdviceId[] {
	if (isStale(situation, "mustWeight")) {
		return adviseNewReading(situation);
	}
	const advice: AdviceId[] = [
		...adviseTemperature(situation),
		...adviseStuck(situation),
		...(situation.statuses.includes("FINISHED")
			? (["SUGAR_LEFT"] as const)
			: []),
		...adviseYeastHelp(situation),
	];
	return advice.length > 0 ? advice : ["MEASURE"];
}

/** Since when the fermentation has looked over: what was added later was for the wine. */
function getEndReachedAt(vat: SugarTestedVat) {
	const firstDryTest = vat.readings.findLast(
		({ sugarGL }) => sugarGL !== null && sugarGL < DRY_BELOW_SUGAR_GL,
	)?.measuredAt;
	const littleSugarAt = getLittleSugarAt(vat);
	if (firstDryTest && littleSugarAt) {
		return firstDryTest < littleSugarAt ? firstDryTest : littleSugarAt;
	}
	return firstDryTest ?? littleSugarAt;
}

/** The dose for the end of the fermentation, or why there is none. */
function adviseEndSo2(vat: AdvisedVat): AdviceId {
	const { isNearLimit, hasUnknownDose } = getSo2Budget(vat);
	if (isNearLimit) {
		return "NO_MORE_SO2";
	}
	return hasUnknownDose ? "SO2_DOSE_MISSING" : "END_SO2";
}

function adviseFinished({ vat }: Situation): AdviceId[] {
	const endReachedAt = getEndReachedAt(vat);
	const advice: AdviceId[] = [];
	if (!hasAddition(vat, FermentationAdditionKind.SO2, endReachedAt)) {
		advice.push(adviseEndSo2(vat));
	}
	if (!hasAddition(vat, FermentationAdditionKind.INERT_GAS, endReachedAt)) {
		advice.push("END_ARGON");
	}
	return advice;
}

const ADVISERS: Record<
	FermentationPhase,
	(situation: Situation) => AdviceId[]
> = {
	BEFORE: adviseBefore,
	DURING: adviseDuring,
	FINISHED: adviseFinished,
};

/** The vat is in enough trouble for options that Demeter does not allow. */
function needsOrganicOptions(situation: Situation, phase: FermentationPhase) {
	const { vat, statuses } = situation;
	if (phase === "FINISHED" || isRestarting(situation)) {
		return false;
	}
	return (
		statuses.includes("NOT_STARTED") ||
		(statuses.includes("STUCK") &&
			!isStale(situation, "mustWeight") &&
			isWithinDemeterSugar(vat) === false)
	);
}

/**
 * What to consider now, the most pressing first, biodynamic before organic. `canOptIn` is true
 * when organic options exist but stay hidden, because the vat is biodynamic.
 */
export function getAdvice(vat: AdvisedVat, now: Date) {
	const statuses = getStatuses(vat, now);
	const situation = { vat, statuses, now };
	const phase = getPhase(vat, statuses);
	const hasOrganicOptions = needsOrganicOptions(situation, phase);
	const showsOrganic = vat.standard === ORGANIC || vat.optedInAt !== null;
	const ids: AdviceId[] = [
		...ADVISERS[phase](situation),
		...(hasOrganicOptions && showsOrganic
			? (["ORGANIC_YEAST", "FRESH_LEES"] as const)
			: []),
	];

	return {
		phase,
		statuses,
		advice: ids.map((id): Advice => ({ id, level: ADVICE_LEVELS[id] })),
		canOptIn: hasOrganicOptions && !showsOrganic,
	};
}
export type VatAdvice = ReturnType<typeof getAdvice>;
