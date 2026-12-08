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
import type { So2Form } from "@/lib/cantinanana/fermentation-schemas";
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

/** Q1–Q7, as `createFermentationSchema` reads them. */
export const toRequiredAnswers = (form: NewVatForm) => ({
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

/** Q8–Q14. Answers typed for a mode the grower then changed are left out. */
export function toDetails(form: NewVatForm) {
	const hasPiedDeCuve =
		form.mode === FermentationMode.PIED_DE_CUVE &&
		(form.piedDeCuveOn || form.piedDeCuveShare);
	const hasYeast =
		form.mode === FermentationMode.INOCULATED &&
		(form.yeastProduct.trim() || form.yeastDose || form.isYeastOrganic);

	return {
		volumeL: parseLitres(form.volume),
		grapeHealth: form.grapeHealth ?? undefined,
		sorting: form.sorting ?? undefined,
		temperatureControl: form.temperatureControl ?? undefined,
		ph: parseDecimal(form.ph),
		protection: toProtection(form),
		piedDeCuve: hasPiedDeCuve
			? {
					addedAt: dayToInstant(form.piedDeCuveOn || form.startedOn),
					dose: parseDecimal(form.piedDeCuveShare),
				}
			: undefined,
		yeast: hasYeast
			? {
					productName: form.yeastProduct,
					dose: parseDecimal(form.yeastDose),
					organic: form.isYeastOrganic,
				}
			: undefined,
	};
}
