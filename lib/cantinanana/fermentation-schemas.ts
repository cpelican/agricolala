import {
	FermentationAdditionKind,
	FermentationMode,
	FermentationStandard,
	GrapeHealth,
	GrapeSorting,
	MustWeightUnit,
	TemperatureControl,
	WineColor,
} from "@prisma/client";
import z from "zod";
import { isPlausibleMustWeight, normalizeMustWeight } from "./must-weight";

// Shared by the dialogs (to show errors next to the fields) and the server actions.

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

// Stops a mistyped year: "26" in a date field is the year 0026.
const isRecentYear = (date: Date) => date.getUTCFullYear() >= 2000;

// A phone's clock can be slightly ahead of the server's.
const pastInstant = z
	.date()
	.refine((date) => date.getTime() <= Date.now() + 5 * MINUTE_MS)
	.refine(isRecentYear);

// A vat can be filled before the last picking day, but not by this much.
const MAX_FILLED_BEFORE_HARVEST_MS = 14 * DAY_MS;

const temperatureC = z.number().min(-5).max(50);
const ph = z.number().min(2).max(5);
const doseGPerHl = z.number().positive().max(1000);
const dosePercent = z.number().positive().max(100);
const productName = z
	.string()
	.trim()
	.max(100)
	.transform((name) => name || undefined);

const mustWeightIn = (unit: MustWeightUnit) =>
	z
		.number()
		.transform((value) => normalizeMustWeight(value, unit))
		.refine((value) => isPlausibleMustWeight(value, unit));

/** A reading of a vat read in `unit`, not before `earliest`. At least one measure is set. */
export const readingSchema = (unit: MustWeightUnit, earliest: Date) =>
	z
		.object({
			measuredAt: pastInstant.refine((date) => date >= earliest, {
				path: ["beforeFilling"],
			}),
			mustWeight: mustWeightIn(unit).optional(),
			temperatureC: temperatureC.optional(),
			ph: ph.optional(),
			sugarGL: z.number().min(0).max(400).optional(),
		})
		.strict()
		.refine(
			({ mustWeight, temperatureC, ph, sugarGL }) =>
				[mustWeight, temperatureC, ph, sugarGL].some(
					(measure) => measure !== undefined,
				),
			{ path: ["measures"] },
		);
export type ReadingInput = z.input<ReturnType<typeof readingSchema>>;

/** When the grower saw the fermentation start, not before `earliest`. */
export const startSchema = (earliest: Date) =>
	z
		.object({
			startObservedAt: pastInstant.refine((date) => date >= earliest, {
				path: ["beforeFilling"],
			}),
		})
		.strict();
export type StartInput = z.input<ReturnType<typeof startSchema>>;

export const mustWeightUnitSchema = z.enum(MustWeightUnit);

/** What the grower weighed. Doses are stored as SO₂. */
export const so2Forms = ["SO2", "METABISULFITE"] as const;
const so2Form = z.enum(so2Forms);
export type So2Form = z.infer<typeof so2Form>;

const doselessKinds: FermentationAdditionKind[] = [
	FermentationAdditionKind.AERATION,
	FermentationAdditionKind.INERT_GAS,
];
export const hasDose = (kind: FermentationAdditionKind) =>
	!doselessKinds.includes(kind);

export const additionSchema = z
	.object({
		kind: z.enum(FermentationAdditionKind),
		addedAt: pastInstant,
		productName: productName.optional(),
		// In % of the vat's volume for a pied de cuve, in g/hL for everything else.
		dose: doseGPerHl.optional(),
		so2Form: so2Form.optional(),
		organic: z.boolean().optional(),
	})
	.strict()
	.refine(
		({ kind, dose }) =>
			kind !== FermentationAdditionKind.PIED_DE_CUVE ||
			dosePercent.optional().safeParse(dose).success,
		{ path: ["dose"] },
	);
export type AdditionInput = z.input<typeof additionSchema>;

const volumeL = z.number().min(1).max(1_000_000);

/** The optional answers. `piedDeCuve` and `yeast` each belong to one mode. */
const detailsSchema = z
	.object({
		volumeL: volumeL.optional(),
		grapeHealth: z.enum(GrapeHealth).optional(),
		sorting: z.enum(GrapeSorting).optional(),
		temperatureControl: z.enum(TemperatureControl).optional(),
		ph: ph.optional(),
		protection: z
			.discriminatedUnion("kind", [
				z
					.object({
						kind: z.literal(FermentationAdditionKind.INERT_GAS),
						addedAt: pastInstant,
					})
					.strict(),
				z
					.object({
						kind: z.literal(FermentationAdditionKind.SO2),
						addedAt: pastInstant,
						dose: doseGPerHl.optional(),
						so2Form,
					})
					.strict(),
			])
			.optional(),
		piedDeCuve: z
			.object({ addedAt: pastInstant, dose: dosePercent.optional() })
			.strict()
			.optional(),
		yeast: z
			.object({
				productName: productName.optional(),
				dose: doseGPerHl.optional(),
				organic: z.boolean().optional(),
			})
			.strict()
			.optional(),
	})
	.strict();

/** The details an advice uses, changed on the vat's page. null erases one. */
export const vatDetailsSchema = z
	.object({
		volumeL: volumeL.nullable().optional(),
		grapeHealth: z.enum(GrapeHealth).nullable().optional(),
		temperatureControl: z.enum(TemperatureControl).nullable().optional(),
	})
	.strict();
export type VatDetailsInput = z.input<typeof vatDetailsSchema>;

const firstMustWeight = z.object({
	mustWeight: z.number(),
	mustWeightUnit: mustWeightUnitSchema,
});
const lotDates = z.object({ harvestedAt: z.date(), filledAt: z.date() });

/** Yeast always makes a vat organic, so one started with selected yeast is. */
export const getStandard = (
	mode: FermentationMode,
	chosen: FermentationStandard,
) =>
	mode === FermentationMode.INOCULATED ? FermentationStandard.ORGANIC : chosen;

export const createFermentationSchema = z
	.object({
		name: z.string().trim().min(1).max(100),
		color: z.enum(WineColor),
		mode: z.enum(FermentationMode).default(FermentationMode.SPONTANEOUS),
		standard: z
			.enum(FermentationStandard)
			.default(FermentationStandard.BIODYNAMIC),
		// A calendar day, kept at midnight UTC whatever the grower's time zone. Somewhere
		// on Earth it is already tomorrow; the dialog compares with the grower's own day.
		harvestedAt: z.iso
			.date()
			.transform((day) => new Date(day))
			.refine((date) => date.getTime() <= Date.now() + DAY_MS)
			.refine(isRecentYear),
		filledAt: pastInstant,
		mustWeightUnit: mustWeightUnitSchema,
		mustWeight: z.number(),
		temperatureC,
		details: detailsSchema.optional(),
	})
	.strict()
	// `when`: checked as soon as the two answers exist, so that the dialog shows every error
	// at once.
	.refine(
		({ mustWeight, mustWeightUnit }) =>
			isPlausibleMustWeight(
				normalizeMustWeight(mustWeight, mustWeightUnit),
				mustWeightUnit,
			),
		{
			path: ["mustWeight"],
			when: ({ value }) => firstMustWeight.safeParse(value).success,
		},
	)
	.refine(
		({ harvestedAt, filledAt }) =>
			harvestedAt.getTime() - filledAt.getTime() <=
			MAX_FILLED_BEFORE_HARVEST_MS,
		{
			path: ["filledBeforeHarvest"],
			when: ({ value }) => lotDates.safeParse(value).success,
		},
	)
	.refine(
		({ mode, details }) =>
			!details?.piedDeCuve || mode === FermentationMode.PIED_DE_CUVE,
		{ path: ["details", "piedDeCuve"] },
	)
	.refine(
		({ mode, details }) =>
			!details?.yeast || mode === FermentationMode.INOCULATED,
		{ path: ["details", "yeast"] },
	)
	.transform((lot) => ({
		...lot,
		mustWeight: normalizeMustWeight(lot.mustWeight, lot.mustWeightUnit),
	}));
export type CreateFermentationInput = z.input<typeof createFermentationSchema>;
