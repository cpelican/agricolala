import { DoseUnit, FermentationAdditionKind } from "@prisma/client";
import { expect, test } from "vitest";
import {
	changeKind,
	getAdditionForm,
	hasSavedSo2Dose,
	toAdditionAnswers,
	type VatAddition,
} from "./addition-form";

const addedAt = new Date("2026-09-20T10:00:00Z");
const newForm = getAdditionForm(undefined, "fr");

test("clears the dose only when its unit changes", () => {
	const form = { ...newForm, dose: "30" };
	expect(changeKind(form, FermentationAdditionKind.YEAST).dose).toBe("30");

	const piedDeCuve = changeKind(form, FermentationAdditionKind.PIED_DE_CUVE);
	expect(piedDeCuve.dose).toBe("");
	expect(
		changeKind({ ...piedDeCuve, dose: "5" }, FermentationAdditionKind.OTHER)
			.dose,
	).toBe("");
});

test("only keeps the answers that apply to the kind", () => {
	const form = { ...newForm, dose: "2,5", isOrganic: true };
	const getAnswers = (kind: FermentationAdditionKind) =>
		toAdditionAnswers({ ...form, kind }, addedAt);

	expect(getAnswers(FermentationAdditionKind.AERATION)).toMatchObject({
		dose: undefined,
		so2Form: undefined,
		organic: undefined,
	});
	expect(getAnswers(FermentationAdditionKind.SO2)).toMatchObject({
		dose: 2.5,
		so2Form: "SO2",
		organic: undefined,
	});
	expect(getAnswers(FermentationAdditionKind.YEAST)).toMatchObject({
		dose: 2.5,
		so2Form: undefined,
		organic: true,
	});
});

test("opens a saved addition with its own answers", () => {
	const saved = {
		id: "addition",
		kind: FermentationAdditionKind.SO2,
		addedAt,
		productName: null,
		dose: 2.5,
		doseUnit: DoseUnit.G_PER_HL,
		organic: null,
		adviceLevel: null,
	} satisfies Partial<VatAddition>;
	expect(getAdditionForm(saved, "fr")).toEqual({
		kind: FermentationAdditionKind.SO2,
		productName: "",
		dose: "2,5",
		so2Form: "SO2",
		isOrganic: false,
	});
	expect(hasSavedSo2Dose(saved)).toBe(true);
	expect(hasSavedSo2Dose({ ...saved, dose: null })).toBe(false);
	expect(hasSavedSo2Dose(undefined)).toBe(false);
});
