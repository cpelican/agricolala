import { FermentationAdditionKind, FermentationStandard } from "@prisma/client";
import z from "zod";

// Every advice of the ladder with its level, and what can be recorded from it (see
// design-docs/fermentation.md, "Spontaneous first: the advice ladder").

const { BIODYNAMIC, ORGANIC } = FermentationStandard;

export const ADVICE_LEVELS = {
	NEW_MUST_WEIGHT: BIODYNAMIC,
	NEW_TEMPERATURE: BIODYNAMIC,
	MEASURE: BIODYNAMIC,
	COOL: BIODYNAMIC,
	HEAT: BIODYNAMIC,
	SUGAR_TEST: BIODYNAMIC,
	SUGAR_LEFT: BIODYNAMIC,
	RESTART_YEAST: BIODYNAMIC,
	AERATION: BIODYNAMIC,
	YEAST_HULLS: BIODYNAMIC,
	AERATION_AND_HULLS: BIODYNAMIC,
	CRUSH_ARGON: BIODYNAMIC,
	END_SO2: BIODYNAMIC,
	NO_MORE_SO2: BIODYNAMIC,
	SO2_DOSE_MISSING: BIODYNAMIC,
	END_ARGON: BIODYNAMIC,
	ORGANIC_YEAST: ORGANIC,
	FRESH_LEES: ORGANIC,
} as const satisfies Record<string, FermentationStandard>;
export type AdviceId = keyof typeof ADVICE_LEVELS;

/** What can be recorded straight from an advice. The level is never taken from the browser. */
export const ADVISED_ADDITIONS = {
	AERATION: { kind: FermentationAdditionKind.AERATION, level: BIODYNAMIC },
	YEAST_HULLS: {
		kind: FermentationAdditionKind.YEAST_HULLS,
		level: BIODYNAMIC,
	},
	RESTART_YEAST: { kind: FermentationAdditionKind.YEAST, level: BIODYNAMIC },
	ARGON: { kind: FermentationAdditionKind.INERT_GAS, level: BIODYNAMIC },
	SO2: { kind: FermentationAdditionKind.SO2, level: BIODYNAMIC },
	ORGANIC_YEAST: { kind: FermentationAdditionKind.YEAST, level: ORGANIC },
	FRESH_LEES: { kind: FermentationAdditionKind.OTHER, level: ORGANIC },
} as const satisfies Record<
	string,
	{ kind: FermentationAdditionKind; level: FermentationStandard }
>;
export const advisedAdditionSchema = z.enum([
	"AERATION",
	"YEAST_HULLS",
	"RESTART_YEAST",
	"ARGON",
	"SO2",
	"ORGANIC_YEAST",
	"FRESH_LEES",
] satisfies (keyof typeof ADVISED_ADDITIONS)[]);
export type AdvisedAddition = z.infer<typeof advisedAdditionSchema>;

/** The additions each advice lets the grower record. */
export const RECORDED_FROM: Partial<Record<AdviceId, AdvisedAddition[]>> = {
	RESTART_YEAST: ["RESTART_YEAST"],
	AERATION: ["AERATION"],
	YEAST_HULLS: ["YEAST_HULLS"],
	AERATION_AND_HULLS: ["AERATION", "YEAST_HULLS"],
	CRUSH_ARGON: ["ARGON"],
	END_SO2: ["SO2"],
	END_ARGON: ["ARGON"],
	ORGANIC_YEAST: ["ORGANIC_YEAST"],
	FRESH_LEES: ["FRESH_LEES"],
};

/** The advices that ask for a measure. */
export const ASKS_FOR_READING: AdviceId[] = [
	"NEW_MUST_WEIGHT",
	"NEW_TEMPERATURE",
	"SUGAR_TEST",
	"SUGAR_LEFT",
];
