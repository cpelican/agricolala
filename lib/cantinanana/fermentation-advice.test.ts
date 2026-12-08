import {
	FermentationAdditionKind,
	FermentationMode,
	FermentationStandard,
	MustWeightUnit,
	TemperatureControl,
	WineColor,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import { type AdvisedVat, getAdvice } from "./fermentation-advice";
import { canRestartWithinDemeter } from "./sugar-test";

const FILLED = new Date("2026-09-20T08:00:00Z").getTime();
const atHour = (hours: number) => new Date(FILLED + hours * 60 * 60 * 1000);

type Reading = AdvisedVat["readings"][number];

interface Measures extends Partial<Omit<Reading, "measuredAt">> {
	hours: number;
}

/** A spontaneous, biodynamic red read in °Oechsle, from its measures oldest first. */
function buildVat(
	measures: Measures[],
	vat: Partial<AdvisedVat> = {},
): AdvisedVat {
	return {
		color: WineColor.RED,
		mode: FermentationMode.SPONTANEOUS,
		standard: FermentationStandard.BIODYNAMIC,
		mustWeightUnit: MustWeightUnit.OECHSLE,
		filledAt: atHour(0),
		startObservedAt: null,
		optedInAt: null,
		temperatureControl: null,
		additions: [],
		readings: measures
			.map(({ hours, ...measured }) => ({
				measuredAt: atHour(hours),
				mustWeight: null,
				temperatureC: null,
				ph: null,
				sugarGL: null,
				...measured,
			}))
			.reverse(),
		...vat,
	};
}

const daily = (mustWeights: number[]): Measures[] =>
	mustWeights.map((mustWeight, day) => ({ hours: day * 24, mustWeight }));

const add = (
	kind: FermentationAdditionKind,
	hours: number,
	dose: number | null = null,
) => ({ kind, addedAt: atHour(hours), dose, adviceLevel: null });

/** The advice at the time of the last reading, unless another time is given. */
function advise(
	vat: AdvisedVat,
	now = vat.readings.at(0)?.measuredAt ?? atHour(0),
) {
	const { advice, canOptIn } = getAdvice(vat, now);
	return { ids: advice.map(({ id }) => id), canOptIn };
}

const organic = { standard: FermentationStandard.ORGANIC };
const optedIn = { optedInAt: atHour(1) };
const ORGANIC_IDS = ["ORGANIC_YEAST", "FRESH_LEES"];

/** Stopped at 40 °Oechsle, with what the sugar test found on the last day. */
const stuck = (sugarGL: number | null, vat: Partial<AdvisedVat> = {}) =>
	buildVat(
		[...daily([90, 70, 50, 40]), { hours: 96, mustWeight: 40, sugarGL }],
		vat,
	);
const waitedTooLong = (vat: Partial<AdvisedVat> = {}) =>
	buildVat([...daily([90]), { hours: 120, mustWeight: 90 }], vat);

describe("the organic level", () => {
	it("is never returned for a biodynamic vat that has not opted in", () => {
		for (const vat of [
			buildVat([]),
			buildVat(daily([90, 70, 50, 30])),
			waitedTooLong(),
			stuck(null),
			stuck(40),
			stuck(80),
		]) {
			for (const hours of [0, 96, 120, 500]) {
				const { advice } = getAdvice(vat, atHour(hours));
				expect(advice.map(({ level }) => level)).not.toContain(
					FermentationStandard.ORGANIC,
				);
			}
		}
	});

	it("is offered at once when the vat has not started", () => {
		expect(advise(waitedTooLong(), atHour(119)).canOptIn).toBe(false);
		expect(advise(waitedTooLong())).toEqual({
			ids: ["CRUSH_ARGON"],
			canOptIn: true,
		});
		for (const vat of [organic, optedIn]) {
			expect(advise(waitedTooLong(vat))).toEqual({
				ids: ["CRUSH_ARGON", ...ORGANIC_IDS],
				canOptIn: false,
			});
		}
	});

	it("asks first for a reading when the last one is from the filling", () => {
		expect(advise(buildVat(daily([90]), organic), atHour(120)).ids).toEqual([
			"NEW_MUST_WEIGHT",
			"CRUSH_ARGON",
			...ORGANIC_IDS,
		]);
	});

	it.each([
		{ sugarGL: 40, expected: ["RESTART_YEAST", "YEAST_HULLS"], opens: false },
		{ sugarGL: 50, expected: ["RESTART_YEAST", "YEAST_HULLS"], opens: false },
		{ sugarGL: 51, expected: ["YEAST_HULLS"], opens: true },
		{ sugarGL: 80, expected: ["YEAST_HULLS"], opens: true },
		{ sugarGL: null, expected: ["SUGAR_TEST", "YEAST_HULLS"], opens: false },
	])("depends on the sugar test of a stuck vat: $sugarGL g/L", ({
		sugarGL,
		expected,
		opens,
	}) => {
		expect(advise(stuck(sugarGL))).toEqual({
			ids: expected,
			canOptIn: opens,
		});
		expect(advise(stuck(sugarGL, organic)).ids).toEqual([
			...expected,
			...(opens ? ORGANIC_IDS : []),
		]);
		expect(canRestartWithinDemeter(stuck(sugarGL), atHour(96))).toBe(
			expected.includes("RESTART_YEAST"),
		);
	});

	it("does not trust a high sugar test from before the last drop", () => {
		const vat = buildVat([
			{ hours: 0, mustWeight: 90 },
			{ hours: 24, mustWeight: 60, sugarGL: 120 },
			{ hours: 48, mustWeight: 20 },
			{ hours: 72, mustWeight: 20 },
		]);
		expect(advise(vat)).toEqual({
			ids: ["SUGAR_TEST", "YEAST_HULLS"],
			canOptIn: false,
		});
	});

	it("waits two days after yeast was added", () => {
		const vat = stuck(80, {
			...organic,
			additions: [add(FermentationAdditionKind.YEAST, 90)],
		});
		expect(advise(vat).ids).toEqual(["YEAST_HULLS"]);
		expect(
			advise(
				{ ...vat, additions: [add(FermentationAdditionKind.YEAST, 48)] },
				atHour(96),
			).ids,
		).toEqual(["YEAST_HULLS", ...ORGANIC_IDS]);
	});

	it("is not offered for a stop seen in an old reading", () => {
		expect(advise(stuck(80), atHour(96 + 48))).toEqual({
			ids: ["NEW_MUST_WEIGHT"],
			canOptIn: false,
		});
	});
});

describe("aeration and yeast hulls", () => {
	// 90 °Oechsle is about 198 g/L: 50 g/L is gone at 66, a third at 58, half at 42.
	it.each([
		{ last: 67, ids: ["MEASURE"] },
		{ last: 66, ids: ["AERATION"] },
		{ last: 59, ids: ["AERATION"] },
		{ last: 58, ids: ["AERATION_AND_HULLS"] },
		{ last: 43, ids: ["AERATION_AND_HULLS"] },
		{ last: 42, ids: ["YEAST_HULLS"] },
	])("at $last °Oechsle: $ids", ({ last, ids }) => {
		expect(advise(buildVat(daily([90, last]))).ids).toEqual(ids);
	});

	it("are not suggested twice", () => {
		const at50 = daily([90, 50]);
		const aeration = add(FermentationAdditionKind.AERATION, 20);
		const hulls = add(FermentationAdditionKind.YEAST_HULLS, 20, 30);
		expect(advise(buildVat(at50, { additions: [aeration] })).ids).toEqual([
			"YEAST_HULLS",
		]);
		expect(advise(buildVat(at50, { additions: [hulls] })).ids).toEqual([
			"AERATION",
		]);
		expect(
			advise(buildVat(at50, { additions: [hulls, aeration] })).ids,
		).toEqual(["MEASURE"]);
	});

	it("brings the hulls forward when the vat slows down", () => {
		expect(advise(buildVat(daily([90, 78, 76]))).ids).toEqual(["YEAST_HULLS"]);
	});

	it("gives the same advice whatever the unit", () => {
		const vat = buildVat(
			[
				{ hours: 0, mustWeight: 1.09 },
				{ hours: 24, mustWeight: 1.05 },
			],
			{ mustWeightUnit: MustWeightUnit.DENSITY },
		);
		expect(advise(vat).ids).toEqual(["AERATION_AND_HULLS"]);
	});
});

describe("readings", () => {
	it("asks for a new one instead of advising on an old one", () => {
		const vat = buildVat(daily([90, 50]));
		expect(advise(vat, atHour(24 + 47)).ids).toEqual(["AERATION_AND_HULLS"]);
		expect(advise(vat, atHour(24 + 48)).ids).toEqual(["NEW_MUST_WEIGHT"]);
	});

	it("handles a vat without any, or with only a temperature", () => {
		expect(advise(buildVat([])).ids).toEqual(["CRUSH_ARGON"]);
		const started = { startObservedAt: atHour(1) };
		expect(advise(buildVat([], started), atHour(2)).ids).toEqual([
			"NEW_MUST_WEIGHT",
		]);
		const onlyWarm = buildVat([{ hours: 2, temperatureC: 33 }], started);
		expect(advise(onlyWarm).ids).toEqual(["COOL", "NEW_MUST_WEIGHT"]);
	});

	it("says nothing more while a protected vat waits", () => {
		const vat = buildVat(daily([90]), {
			additions: [add(FermentationAdditionKind.INERT_GAS, 0)],
		});
		expect(advise(vat)).toEqual({ ids: [], canOptIn: false });
	});
});

describe("temperature", () => {
	const at = (temperatureC: number, control: TemperatureControl | null) =>
		advise(
			buildVat(
				[
					{ hours: 0, mustWeight: 90 },
					{ hours: 24, mustWeight: 80, temperatureC },
				],
				{ temperatureControl: control },
			),
		).ids;

	it.each([
		{ control: null, hot: "COOL", cold: "HEAT" },
		{ control: TemperatureControl.BOTH, hot: "COOL", cold: "HEAT" },
		{ control: TemperatureControl.COOLING, hot: "COOL", cold: "MEASURE" },
		{ control: TemperatureControl.HEATING, hot: "MEASURE", cold: "HEAT" },
		{ control: TemperatureControl.NONE, hot: "MEASURE", cold: "MEASURE" },
	])("only advises what $control can do", ({ control, hot, cold }) => {
		expect(at(33, control)).toEqual([hot]);
		expect(at(31, control)).toEqual([hot]);
		expect(at(15, control)).toEqual([cold]);
	});

	it("asks to measure again when the last temperature is old", () => {
		const vat = buildVat([
			{ hours: 0, mustWeight: 90, temperatureC: 15 },
			{ hours: 48, mustWeight: 80 },
		]);
		expect(advise(vat).ids).toEqual(["NEW_TEMPERATURE"]);
	});
});

describe("the end", () => {
	const finished = (
		sugarGL: number | null,
		additions: AdvisedVat["additions"] = [],
	) =>
		buildVat(
			[...daily([90, 50, 10, -5]), { hours: 96, mustWeight: -5, sugarGL }],
			{ additions },
		);

	it("suggests SO₂ and argon, also weeks later", () => {
		expect(advise(finished(null)).ids).toEqual(["END_SO2", "END_ARGON"]);
		expect(advise(finished(1), atHour(1000)).ids).toEqual([
			"END_SO2",
			"END_ARGON",
		]);
	});

	it("waits while the sugar test still finds sugar", () => {
		expect(advise(finished(8)).ids).toContain("SUGAR_LEFT");
		expect(advise(finished(8)).ids).not.toContain("END_SO2");
		expect(advise(finished(2)).ids).toContain("SUGAR_LEFT");
	});

	it("believes a dry sugar test before the hydrometer", () => {
		const vat = stuck(1.5);
		expect(advise(vat)).toEqual({
			ids: ["END_SO2", "END_ARGON"],
			canOptIn: false,
		});
		expect(canRestartWithinDemeter(vat, atHour(96))).toBe(false);
	});

	it("counts what was added since the end, not at crush", () => {
		const { SO2, INERT_GAS } = FermentationAdditionKind;
		expect(
			advise(finished(1, [add(SO2, 0, 4), add(INERT_GAS, 0)])).ids,
		).toEqual(["END_SO2", "END_ARGON"]);
		expect(
			advise(finished(1, [add(SO2, 80, 4), add(INERT_GAS, 80)])).ids,
		).toEqual([]);
	});

	it("gives no dose near the limit, or when one is missing", () => {
		const { SO2 } = FermentationAdditionKind;
		expect(advise(finished(1, [add(SO2, 0, 8)])).ids[0]).toBe("NO_MORE_SO2");
		expect(advise(finished(1, [add(SO2, 0)])).ids[0]).toBe("SO2_DOSE_MISSING");
	});
});
