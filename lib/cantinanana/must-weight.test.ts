import { MustWeightUnit } from "@prisma/client";
import { describe, expect, test } from "vitest";
import {
	densityToMustWeight,
	isPlausibleMustWeight,
	mustWeightToDensity,
	normalizeMustWeight,
} from "./must-weight";

const { BABO, BRIX, OECHSLE, DENSITY } = MustWeightUnit;

describe("must weight conversions", () => {
	// The table of thresholds in design-docs/fermentation.md, below zero included.
	test.each([
		{ density: 1.01, oechsle: 10, babo: 2.2, brix: 2.6 },
		{ density: 1, oechsle: 0, babo: 0, brix: 0 },
		{ density: 0.995, oechsle: -5, babo: -1.1, brix: -1.3 },
	])("density $density in every unit", ({ density, oechsle, babo, brix }) => {
		expect(densityToMustWeight(density, DENSITY)).toBe(density);
		expect(densityToMustWeight(density, OECHSLE)).toBeCloseTo(oechsle, 6);
		expect(densityToMustWeight(density, BABO)).toBeCloseTo(babo, 1);
		expect(densityToMustWeight(density, BRIX)).toBeCloseTo(brix, 1);
	});

	test("a ripe must", () => {
		expect(mustWeightToDensity(90, OECHSLE)).toBeCloseTo(1.09, 6);
		// 18 × (4.54 + 0.022 × 18) = 88.85 °Oe
		expect(mustWeightToDensity(18, BABO)).toBeCloseTo(1.08885, 5);
		// 1 + 21.5 / (258.6 − 227.1 × 21.5 / 258.2)
		expect(mustWeightToDensity(21.5, BRIX)).toBeCloseTo(1.0897, 4);
	});

	test.each([BABO, BRIX, OECHSLE, DENSITY])("%s there and back", (unit) => {
		for (const density of [0.985, 0.995, 1, 1.05, 1.13]) {
			const value = densityToMustWeight(density, unit);
			expect(mustWeightToDensity(value, unit)).toBeCloseTo(density, 9);
		}
	});
});

test("density is typed 1.090 or 1090; other units stay as typed", () => {
	expect(normalizeMustWeight(1090, DENSITY)).toBe(1.09);
	expect(normalizeMustWeight(1.09, DENSITY)).toBe(1.09);
	expect(normalizeMustWeight(994, DENSITY)).toBe(0.994);
	expect(normalizeMustWeight(0.994, DENSITY)).toBe(0.994);
	expect(normalizeMustWeight(-1.2, BABO)).toBe(-1.2);
	expect(normalizeMustWeight(105, OECHSLE)).toBe(105);
});

test("refuses values that cannot be a must or a wine in that unit", () => {
	expect(isPlausibleMustWeight(-1.5, BABO)).toBe(true);
	expect(isPlausibleMustWeight(25, BABO)).toBe(true);
	expect(isPlausibleMustWeight(1090, BABO)).toBe(false);
	// The Babo formula climbs back to plausible densities far below zero.
	expect(isPlausibleMustWeight(-200, BABO)).toBe(false);
	expect(isPlausibleMustWeight(0.992, DENSITY)).toBe(true);
	expect(isPlausibleMustWeight(21.5, DENSITY)).toBe(false);
	expect(isPlausibleMustWeight(-1, DENSITY)).toBe(false);
	expect(isPlausibleMustWeight(Number.NaN, BRIX)).toBe(false);
});
