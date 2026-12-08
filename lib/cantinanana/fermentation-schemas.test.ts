import { MustWeightUnit, WineColor } from "@prisma/client";
import { expect, test } from "vitest";
import {
	createFermentationSchema,
	readingSchema,
	startSchema,
} from "./fermentation-schemas";
import { getIssuePaths } from "./issue-paths";

const answers = {
	name: "Vat 1",
	color: WineColor.RED,
	harvestedAt: "2026-09-19",
	filledAt: new Date("2026-09-20T10:00:00Z"),
	mustWeightUnit: MustWeightUnit.BABO,
	mustWeight: 21.5,
	temperatureC: 20,
};

const getRefused = (changes: object) => {
	const result = createFermentationSchema.safeParse({ ...answers, ...changes });
	return result.success ? [] : [...getIssuePaths(result.error)].sort();
};

test("reports every refused answer at once", () => {
	expect(getRefused({})).toEqual([]);
	expect(getRefused({ name: "", color: undefined, mustWeight: 1090 })).toEqual([
		"color",
		"mustWeight",
		"name",
	]);
	expect(
		getRefused({ name: "", filledAt: new Date("2026-08-20T10:00:00Z") }),
	).toEqual(["filledBeforeHarvest", "name"]);
	// Nothing to compare: only the missing answers.
	expect(getRefused({ harvestedAt: "", mustWeight: undefined })).toEqual([
		"harvestedAt",
		"mustWeight",
	]);
});

test("a reading cannot be taken before the earliest moment given", () => {
	const earliest = new Date("2026-09-20T00:00:00Z");
	const schema = readingSchema(MustWeightUnit.BABO, earliest);
	expect(schema.safeParse({ measuredAt: earliest, ph: 3.3 }).success).toBe(
		true,
	);

	const result = schema.safeParse({
		measuredAt: new Date("2026-09-19T23:59:00Z"),
		ph: 3.3,
	});
	expect(result.success).toBe(false);
	expect(result.error && [...getIssuePaths(result.error)]).toEqual([
		"measuredAt.beforeFilling",
	]);
});

test("a start is between the day the vat was filled and now", () => {
	const earliest = new Date("2026-09-20T00:00:00Z");
	const getStartErrors = (startObservedAt: Date) => {
		const result = startSchema(earliest).safeParse({ startObservedAt });
		return result.success ? [] : [...getIssuePaths(result.error)];
	};
	expect(getStartErrors(earliest)).toEqual([]);
	expect(getStartErrors(new Date())).toEqual([]);
	expect(getStartErrors(new Date("2026-09-19T23:59:00Z"))).toEqual([
		"startObservedAt.beforeFilling",
	]);
	expect(getStartErrors(new Date(Date.now() + 3_600_000))).toEqual([
		"startObservedAt",
	]);
	// An emptied field.
	expect(getStartErrors(new Date(""))).toEqual(["startObservedAt"]);
});
