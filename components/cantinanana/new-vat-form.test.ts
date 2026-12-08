import {
	FermentationAdditionKind,
	FermentationMode,
	MustWeightUnit,
	WineColor,
} from "@prisma/client";
import { addDays } from "date-fns";
import { expect, test } from "vitest";
import { toDayInput } from "@/lib/cantinanana/date-inputs";
import {
	getInitialForm,
	type NewVatForm,
	validateNewVat,
} from "./new-vat-form";

const form: NewVatForm = {
	...getInitialForm(MustWeightUnit.BABO),
	name: "Vat 1",
	color: WineColor.RED,
	harvestedOn: "2026-09-19",
	startedOn: "2026-09-20",
	mustWeight: "21,5",
	temperature: "20",
};
const validate = (changes: Partial<NewVatForm>, hasDetails = true) =>
	validateNewVat({ ...form, ...changes }, hasDetails);

test("reads the required answers and keeps the picking date as a day", () => {
	const { vat, errors } = validate({}, false);
	expect([...errors]).toEqual([]);
	expect(vat).toMatchObject({
		name: "Vat 1",
		harvestedAt: "2026-09-19",
		mustWeight: 21.5,
		temperatureC: 20,
	});
	expect(vat?.details).toBeUndefined();
});

test("reports missing answers and a picking date in the future together", () => {
	const tomorrow = toDayInput(addDays(new Date(), 1));
	const { vat, errors } = validate({
		name: "",
		color: null,
		harvestedOn: tomorrow,
		startedOn: toDayInput(new Date()),
	});
	expect(vat).toBeNull();
	expect([...errors].sort()).toEqual(["color", "harvestedAt", "name"]);
});

test("refuses tomorrow as the picking date, even with every other answer right", () => {
	const { vat, errors } = validate({
		harvestedOn: toDayInput(addDays(new Date(), 1)),
		startedOn: toDayInput(new Date()),
	});
	expect(vat).toBeNull();
	expect([...errors]).toEqual(["harvestedAt"]);
});

test("ignores the details when they are skipped", () => {
	expect(validate({ ph: "abc" }).vat).toBeNull();
	expect(validate({ ph: "abc" }, false).vat).not.toBeNull();
});

test("only keeps the details of the chosen mode", () => {
	const typed = { piedDeCuveShare: "5", yeastProduct: "Yeast A" };
	const getDetails = (mode: FermentationMode) =>
		validate({ ...typed, mode }).vat?.details;

	const spontaneous = getDetails(FermentationMode.SPONTANEOUS);
	expect(spontaneous?.piedDeCuve).toBeUndefined();
	expect(spontaneous?.yeast).toBeUndefined();

	const piedDeCuve = getDetails(FermentationMode.PIED_DE_CUVE);
	// Without a date of its own, it is added when the vat starts.
	expect(piedDeCuve?.piedDeCuve).toEqual({
		addedAt: new Date("2026-09-20T12:00"),
		dose: 5,
	});
	expect(piedDeCuve?.yeast).toBeUndefined();

	const inoculated = getDetails(FermentationMode.INOCULATED);
	expect(inoculated?.piedDeCuve).toBeUndefined();
	expect(inoculated?.yeast).toEqual({
		productName: "Yeast A",
		dose: undefined,
		organic: false,
	});
});

test("adds no yeast or pied de cuve when nothing was answered", () => {
	expect(
		validate({ mode: FermentationMode.PIED_DE_CUVE }).vat?.details?.piedDeCuve,
	).toBeUndefined();
	expect(
		validate({ mode: FermentationMode.INOCULATED }).vat?.details?.yeast,
	).toBeUndefined();
});

test("dates the protection from the picking, unless another day is given", () => {
	expect(validate({ protection: "NONE" }).vat?.details?.protection).toBe(
		undefined,
	);
	expect(
		validate({ protection: "INERT_GAS" }).vat?.details?.protection,
	).toEqual({
		kind: FermentationAdditionKind.INERT_GAS,
		addedAt: new Date("2026-09-19T12:00"),
	});
	expect(
		validate({
			protection: "SO2",
			protectedOn: "2026-09-20",
			so2Form: "METABISULFITE",
			so2Dose: "4",
		}).vat?.details?.protection,
	).toEqual({
		kind: FermentationAdditionKind.SO2,
		addedAt: new Date("2026-09-20T12:00"),
		dose: 4,
		so2Form: "METABISULFITE",
	});
	expect([
		...validate({ protection: "INERT_GAS", protectedOn: "" }).errors,
	]).toEqual(["details.protection.addedAt"]);
});
