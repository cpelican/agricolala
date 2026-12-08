import {
	FermentationAdditionKind,
	FermentationStandard,
	WineColor,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import { toGrams } from "./dose";
import { capSo2Dose, END_SO2_DOSE, getSo2Budget } from "./fermentation-so2";

const { BIODYNAMIC, ORGANIC } = FermentationStandard;
const { RED, ROSE, WHITE } = WineColor;

/** A vat with these SO₂ doses, in g/hL. */
const getBudget = (
	doses: (number | null)[],
	color: WineColor = RED,
	standard: FermentationStandard = BIODYNAMIC,
) =>
	getSo2Budget({
		color,
		standard,
		additions: doses.map((dose) => ({
			kind: FermentationAdditionKind.SO2,
			dose,
		})),
	});

describe("the SO₂ of a vat", () => {
	it.each([
		[BIODYNAMIC, RED, 100],
		[BIODYNAMIC, WHITE, 140],
		[BIODYNAMIC, ROSE, 140],
		[ORGANIC, RED, 100],
		[ORGANIC, WHITE, 150],
		[ORGANIC, ROSE, 150],
	])("%s %s has a limit of %i mg/L", (standard, color, limit) => {
		expect(getBudget([], color, standard).limitMgL).toBe(limit);
	});

	it("adds up the SO₂ only, in mg/L", () => {
		const budget = getSo2Budget({
			color: RED,
			standard: BIODYNAMIC,
			additions: [
				{ kind: FermentationAdditionKind.SO2, dose: 4 },
				{ kind: FermentationAdditionKind.YEAST_HULLS, dose: 30 },
				{ kind: FermentationAdditionKind.SO2, dose: 1.1 },
			],
		});
		expect(budget).toMatchObject({ addedMgL: 51, hasUnknownDose: false });
	});

	it("warns from 80 % of the limit, and above it", () => {
		expect(getBudget([7.9])).toMatchObject({ isNearLimit: false });
		expect(getBudget([8])).toMatchObject({
			isNearLimit: true,
			isOverLimit: false,
		});
		expect(getBudget([10])).toMatchObject({ isOverLimit: false });
		expect(getBudget([10.1])).toMatchObject({ isOverLimit: true });
	});
});

describe("the dose at the end of the fermentation", () => {
	it.each([
		{ added: 0, dose: { min: 4, max: 6 } },
		{ added: 4, dose: { min: 4, max: 6 } },
		{ added: 5.76, dose: { min: 4, max: 4.2 } },
		{ added: 7, dose: { min: 3, max: 3 } },
	])("is $dose g/hL in a red with $added g/hL", ({ added, dose }) => {
		expect(capSo2Dose(END_SO2_DOSE, getBudget([added]))).toEqual(dose);
	});

	it("never takes the sum over the limit", () => {
		for (const color of Object.values(WineColor)) {
			for (const standard of Object.values(FermentationStandard)) {
				for (let added = 0; added < 20; added += 0.13) {
					const budget = getBudget([added], color, standard);
					const dose = capSo2Dose(END_SO2_DOSE, budget) ?? { max: 0 };
					expect(
						dose.max === 0 ||
							budget.addedMgL + dose.max * 10 <= budget.limitMgL,
					).toBe(true);
				}
			}
		}
	});

	it("is left out near the limit, or when a dose is missing", () => {
		expect(capSo2Dose(END_SO2_DOSE, getBudget([8]))).toBeNull();
		expect(capSo2Dose(END_SO2_DOSE, getBudget([2, null]))).toBeNull();
	});
});

it("turns g/hL into grams, rounded down", () => {
	expect(toGrams({ min: 20, max: 40 }, 1200)).toEqual({ min: 240, max: 480 });
	expect(toGrams({ min: 20, max: 40 }, 1234)).toEqual({ min: 246, max: 493 });
	expect(toGrams({ min: 4, max: 6 }, 54)).toEqual({ min: 2.1, max: 3.2 });
});
