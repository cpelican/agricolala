import {
	FermentationAdditionKind,
	FermentationMode,
	FermentationStandard,
	type GrapeHealth,
	type GrapeSorting,
	type MustWeightUnit,
	type TemperatureControl,
	type WineColor,
} from "@prisma/client";
import { dayToInstant, toDayInput } from "@/lib/cantinanana/date-inputs";
import {
	createFermentationSchema,
	type So2Form,
} from "@/lib/cantinanana/fermentation-schemas";
import { getIssuePaths } from "@/lib/cantinanana/issue-paths";
import { parseDecimal, parseLitres } from "@/lib/cantinanana/parse-number";

export const protections = ["NONE", "INERT_GAS", "SO2"] as const;
type Protection = (typeof protections)[number];

// The type of a field's later answers, without asserting it.
const answer = <Value>(value: Value): Value => value;
const noAnswer = <Value>(): Value | null => null;

/** What the dialog's fields hold: text for numbers and dates, null for no answer. */
export const getInitialForm = (unit: MustWeightUnit) => ({
	name: "",
	color: noAnswer<WineColor>(),
	mode: answer<FermentationMode>(FermentationMode.SPONTANEOUS),
	standard: answer<FermentationStandard>(FermentationStandard.BIODYNAMIC),
	harvestedOn: "",
	startedOn: toDayInput(new Date()),
	mustWeightUnit: unit,
	mustWeight: "",
	temperature: "",
	volume: "",
	grapeHealth: noAnswer<GrapeHealth>(),
	sorting: noAnswer<GrapeSorting>(),
	protection: noAnswer<Protection>(),
	protectedOn: noAnswer<string>(),
	so2Form: answer<So2Form>("SO2"),
	so2Dose: "",
	piedDeCuveOn: "",
	piedDeCuveShare: "",
	yeastProduct: "",
	yeastDose: "",
	isYeastOrganic: false,
	temperatureControl: noAnswer<TemperatureControl>(),
	ph: "",
});

export type NewVatForm = ReturnType<typeof getInitialForm>;

/** The required answers, as `createFermentationSchema` reads them. */
const toRequiredAnswers = (form: NewVatForm) => ({
	name: form.name,
	color: form.color ?? undefined,
	mode: form.mode,
	standard: form.standard,
	harvestedAt: form.harvestedOn,
	startedAt: dayToInstant(form.startedOn),
	mustWeightUnit: form.mustWeightUnit,
	mustWeight: parseDecimal(form.mustWeight),
	temperatureC: parseDecimal(form.temperature),
});

// Grapes are crushed when they are picked, unless the grower says otherwise. An emptied
// field stays empty: browsers also send "" while a date is being typed.
export const getProtectedOn = (form: NewVatForm) =>
	form.protectedOn ?? form.harvestedOn;

function toProtection(form: NewVatForm) {
	const addedAt = dayToInstant(getProtectedOn(form));
	if (form.protection === "INERT_GAS") {
		return { kind: FermentationAdditionKind.INERT_GAS, addedAt };
	}
	if (form.protection === "SO2") {
		return {
			kind: FermentationAdditionKind.SO2,
			addedAt,
			dose: parseDecimal(form.so2Dose),
			so2Form: form.so2Form,
		};
	}
	return undefined;
}

function toPiedDeCuve(form: NewVatForm) {
	if (!form.piedDeCuveOn && !form.piedDeCuveShare) {
		return undefined;
	}
	return {
		addedAt: dayToInstant(form.piedDeCuveOn || form.startedOn),
		dose: parseDecimal(form.piedDeCuveShare),
	};
}

function toYeast(form: NewVatForm) {
	if (!form.yeastProduct.trim() && !form.yeastDose && !form.isYeastOrganic) {
		return undefined;
	}
	return {
		productName: form.yeastProduct,
		dose: parseDecimal(form.yeastDose),
		organic: form.isYeastOrganic,
	};
}

// Answers typed for a mode the grower then changed are left out.
const toDetails = (form: NewVatForm) => ({
	volumeL: parseLitres(form.volume),
	grapeHealth: form.grapeHealth ?? undefined,
	sorting: form.sorting ?? undefined,
	temperatureControl: form.temperatureControl ?? undefined,
	ph: parseDecimal(form.ph),
	protection: toProtection(form),
	piedDeCuve:
		form.mode === FermentationMode.PIED_DE_CUVE
			? toPiedDeCuve(form)
			: undefined,
	yeast: form.mode === FermentationMode.INOCULATED ? toYeast(form) : undefined,
});

/**
 * Checks the form with the schema the action runs. Returns the vat to create, or null and
 * the paths of the refused answers.
 */
export function validateNewVat(form: NewVatForm, hasDetails: boolean) {
	const result = createFermentationSchema.safeParse({
		...toRequiredAnswers(form),
		details: hasDetails ? toDetails(form) : undefined,
	});
	const errors = result.success
		? new Set<string>()
		: getIssuePaths(result.error);
	// The schema accepts tomorrow, for other time zones.
	if (form.harvestedOn > toDayInput(new Date())) {
		errors.add("harvestedAt");
	}
	return {
		vat:
			result.success && errors.size === 0
				? { ...result.data, harvestedAt: form.harvestedOn }
				: null,
		errors,
	};
}
