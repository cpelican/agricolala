import { FermentationMode, MustWeightUnit, WineColor } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
	type CheckedVat,
	compareUrgency,
	type FermentationStatus,
	getStatuses,
	hasLowActivity,
	isWaitingToStart,
	needsChecking,
} from "./fermentation-curve";
import { densityToMustWeight } from "./must-weight";

const FILLED = new Date("2026-09-20T08:00:00Z").getTime();

const atHour = (hours: number) => new Date(FILLED + hours * 60 * 60 * 1000);

interface Measure {
	hours: number;
	mustWeight?: number;
	temperatureC?: number;
	ph?: number;
}

/** A red with selected yeast read in °Babo, from its measures oldest first. */
function buildVat(measures: Measure[], vat: Partial<CheckedVat> = {}) {
	return {
		color: WineColor.RED,
		mode: FermentationMode.INOCULATED,
		mustWeightUnit: MustWeightUnit.BABO,
		filledAt: atHour(0),
		startObservedAt: null,
		readings: measures
			.map(({ hours, mustWeight, temperatureC, ph }) => ({
				measuredAt: atHour(hours),
				mustWeight: mustWeight ?? null,
				temperatureC: temperatureC ?? null,
				ph: ph ?? null,
			}))
			.reverse(),
		...vat,
	} satisfies CheckedVat;
}

/** The statuses at the time of the last reading, unless another time is given. */
const check = (
	vat: CheckedVat,
	now = vat.readings.at(0)?.measuredAt ?? atHour(0),
) => getStatuses(vat, now);

const daily = (mustWeights: number[]): Measure[] =>
	mustWeights.map((mustWeight, day) => ({ hours: day * 24, mustWeight }));

describe("waiting to start", () => {
	it.each([
		[FermentationMode.INOCULATED, 48],
		[FermentationMode.PIED_DE_CUVE, 72],
		[FermentationMode.SPONTANEOUS, 120],
	])("%s can wait %i hours, then it has not started", (mode, window) => {
		const oneReading = buildVat(daily([20]), { mode });
		const flat = buildVat(daily([20, 20]), { mode });
		for (const vat of [oneReading, flat, buildVat([], { mode })]) {
			expect(check(vat, atHour(window - 1))).toEqual(["WAITING"]);
			expect(check(vat, atHour(window))).toEqual(["NOT_STARTED"]);
		}
	});

	it("counts from when the must went into the vat, not from the first reading", () => {
		const vat = buildVat([{ hours: 40, mustWeight: 20 }]);
		expect(check(vat, atHour(48))).toEqual(["NOT_STARTED"]);
	});

	it("still shows the other problems", () => {
		const vat = buildVat([
			{ hours: 0, mustWeight: 20, temperatureC: 12, ph: 2.9 },
		]);
		expect(check(vat)).toEqual(["TOO_COLD", "LOW_PH", "WAITING"]);
		expect(check(vat, atHour(48))).toEqual([
			"NOT_STARTED",
			"TOO_COLD",
			"LOW_PH",
		]);
	});

	describe("started by a drop, read in °Oechsle", () => {
		const checkDaily = (
			mustWeights: number[],
			mode: FermentationMode = FermentationMode.INOCULATED,
		) =>
			check(
				buildVat(daily(mustWeights), {
					mode,
					mustWeightUnit: MustWeightUnit.OECHSLE,
				}),
			);

		it("needs a clear drop, not one step of the hydrometer", () => {
			expect(checkDaily([90, 88])).toEqual(["WAITING"]);
			expect(checkDaily([90, 87])).toEqual(["NORMAL"]);
			expect(checkDaily([90, 89, 88])).toEqual(["NOT_STARTED"]);
		});

		it("stays started when the must weight rises a little", () => {
			const { SPONTANEOUS } = FermentationMode;
			expect(checkDaily([90, 87], SPONTANEOUS)).toEqual(["NORMAL"]);
			expect(checkDaily([90, 87, 88], SPONTANEOUS)).toEqual(["FERMENTING"]);
			expect(checkDaily([90, 87, 88, 84], SPONTANEOUS)).toEqual(["NORMAL"]);
			// Past the window, a vat that went no further has stopped.
			expect(checkDaily([90, 87, 88, 88, 88, 88], SPONTANEOUS)).toEqual([
				"STUCK",
			]);
		});

		it("has not started when the must weight rises, then settles back", () => {
			const { SPONTANEOUS } = FermentationMode;
			expect(checkDaily([88, 91, 88], SPONTANEOUS)).toEqual(["WAITING"]);
			expect(checkDaily([88, 91, 88, 88], SPONTANEOUS)).toEqual(["WAITING"]);
			expect(checkDaily([88, 91, 88, 88, 88, 88], SPONTANEOUS)).toEqual([
				"NOT_STARTED",
			]);
			expect(checkDaily([88, 91, 88, 85], SPONTANEOUS)).toEqual(["NORMAL"]);
		});

		it("counts the drop from the highest must weight past the window", () => {
			expect(checkDaily([88, 94, 88])).toEqual(["NORMAL"]);
			expect(checkDaily([88, 94, 94])).toEqual(["NOT_STARTED"]);
		});

		it("can stop inside the start window", () => {
			expect(checkDaily([90, 60, 60])).toEqual(["STUCK"]);
		});

		it("is fermenting when the drop is too recent to say more", () => {
			const vat = buildVat([
				{ hours: 0, mustWeight: 20 },
				{ hours: 10, mustWeight: 18 },
			]);
			expect(check(vat)).toEqual(["FERMENTING"]);
		});

		it("is not waiting when it is already dry", () => {
			expect(checkDaily([-5])).toEqual(["TOO_FEW_READINGS"]);
			expect(checkDaily([-5, -5])).toEqual(["FINISHED"]);
		});
	});
});

describe("a recorded start", () => {
	const started = (
		measures: Measure[],
		startHours: number,
		color: WineColor = WineColor.RED,
	) => buildVat(measures, { color, startObservedAt: atHour(startHours) });

	it("ends the wait, even after the window", () => {
		expect(check(started(daily([20]), 10), atHour(10))).toEqual(["FERMENTING"]);
		expect(check(started(daily([20]), 200), atHour(201))).toEqual([
			"FERMENTING",
		]);
	});

	it("shows next to another problem", () => {
		const vat = started([{ hours: 0, mustWeight: 20, temperatureC: 12 }], 10);
		expect(check(vat, atHour(11))).toEqual(["TOO_COLD", "FERMENTING"]);
	});

	it.each([
		[WineColor.RED, 48],
		[WineColor.ROSE, 48],
		[WineColor.WHITE, 96],
	])("gives a %s %i hours to drop before it is stopped", (color, hours) => {
		const readAfter = (after: number) =>
			check(
				started(
					[
						{ hours: 0, mustWeight: 20 },
						{ hours: 24, mustWeight: 20 },
						{ hours: 24 + after, mustWeight: 20 },
					],
					24,
					color,
				),
			);
		expect(readAfter(hours - 1)).toEqual(["FERMENTING"]);
		expect(readAfter(hours)).toEqual(["STUCK"]);
	});

	it("asks for a reading when none came in that time", () => {
		const vat = started(daily([20]), 10);
		expect(check(vat, atHour(57))).toEqual(["FERMENTING"]);
		expect(check(vat, atHour(58))).toEqual(["TOO_FEW_READINGS"]);
	});

	it("does not call the only must weight a plateau", () => {
		const vat = started([{ hours: 72, mustWeight: 20 }], 10);
		expect(check(vat)).toEqual(["TOO_FEW_READINGS"]);
	});

	it("changes nothing once the must weight has dropped", () => {
		for (const mustWeights of [
			[20, 17],
			[20, 14, 8, 5, 5],
			[20, 12, 5, -1.5, -1.5],
		]) {
			const measures = daily(mustWeights);
			expect(check(started(measures, 10))).toEqual(check(buildVat(measures)));
		}
	});
});

describe("must weight", () => {
	it("is normal all along a steady fermentation", () => {
		const mustWeights = [20, 19, 16.5, 13, 9.5, 6, 3, 1.5, 0.5, -0.5];
		const statuses = mustWeights
			.slice(1)
			.map((_, index) =>
				check(buildVat(daily(mustWeights.slice(0, index + 2)))),
			);
		expect(statuses).toEqual(statuses.map(() => ["NORMAL"]));
	});

	it.each([
		["no reading", []],
		["one reading", daily([20])],
		[
			"no must weight",
			[
				{ hours: 0, temperatureC: 24 },
				{ hours: 24, ph: 3.4 },
			],
		],
		[
			"one must weight among other readings",
			[
				{ hours: 0, mustWeight: 20 },
				{ hours: 24, temperatureC: 24 },
			],
		],
		[
			"two readings an hour apart",
			[
				{ hours: 0, mustWeight: 20 },
				{ hours: 1, mustWeight: 20 },
			],
		],
	])("waits for the start with %s", (_, measures: Measure[]) => {
		expect(check(buildVat(measures))).toEqual(["WAITING"]);
	});

	it.each([
		["stopped, going up a little", [20, 12, 5, 1, 1.4], "STUCK"],
		["finished, going up a little", [20, 12, 5, -1.5, -1.1], "FINISHED"],
		["stopped at 5 °Babo", [20, 14, 8, 5, 5], "STUCK"],
		["finished at −0.5 °Babo", [20, 12, 5, -0.5, -0.5], "FINISHED"],
		["finished at −1.5 °Babo", [20, 12, 5, -1.5, -1.5], "FINISHED"],
		["still dropping below 0", [20, 12, 5, -0.5, -1.5], "NORMAL"],
		["slowing far from the end", [20, 15, 10, 9], "SLOWING"],
		["slowing near the end, as expected", [20, 12, 4, 2, 1.5], "NORMAL"],
	])("%s", (_, mustWeights, status) => {
		expect(check(buildVat(daily(mustWeights)))).toEqual([status]);
	});

	describe("a plateau with sugar left", () => {
		const getStatusesAfter = (
			start: number[],
			plateau: number[],
			color: WineColor,
		) =>
			plateau.map(
				(_, index) =>
					check(
						buildVat(daily([...start, ...plateau.slice(0, index + 1)]), {
							color,
							mustWeightUnit: MustWeightUnit.OECHSLE,
						}),
					)[0],
			);

		it("stops a white after four days, and says it is slowing until then", () => {
			expect(
				getStatusesAfter([90, 70, 50, 30], [30, 30, 30, 30], WineColor.WHITE),
			).toEqual(["SLOWING", "SLOWING", "SLOWING", "STUCK"]);
		});

		it("stops a white near the end after four days too", () => {
			expect(
				getStatusesAfter([90, 60, 30, 6], [6, 6, 6, 6], WineColor.WHITE),
			).toEqual(["NORMAL", "NORMAL", "NORMAL", "STUCK"]);
		});

		it.each([WineColor.ROSE, WineColor.RED])("stops a %s at once", (color) => {
			expect(getStatusesAfter([90, 70, 50, 30], [30], color)).toEqual([
				"STUCK",
			]);
		});

		it("never stops a white that keeps dropping slowly", () => {
			const tail = [7.2, 6.4, 5.6, 4.8, 4, 3.2, 2.4, 1.6, 0.8];
			expect(getStatusesAfter([90, 60, 30, 8], tail, WineColor.WHITE)).toEqual(
				tail.map(() => "NORMAL"),
			);
		});

		it("needs a reading from four days before to stop a white", () => {
			const vat = buildVat(
				[
					{ hours: 0, mustWeight: 20 },
					{ hours: 48, mustWeight: 5 },
					{ hours: 143, mustWeight: 5 },
				],
				{ color: WineColor.WHITE },
			);
			expect(check(vat)).toEqual(["SLOWING"]);
		});

		it("still calls a dry white finished at the first plateau", () => {
			expect(getStatusesAfter([90, 60, 30, -5], [-5], WineColor.WHITE)).toEqual(
				["FINISHED"],
			);
		});
	});

	it("compares daily rates, not readings, on uneven intervals", () => {
		// 5 °Babo in one day, then 5 in four days, then 2.5 in half a day.
		const measures = [
			{ hours: 0, mustWeight: 20 },
			{ hours: 24, mustWeight: 15 },
			{ hours: 120, mustWeight: 10 },
			{ hours: 132, mustWeight: 7.5 },
		];
		expect(check(buildVat(measures.slice(0, 3)))).toEqual(["SLOWING"]);
		expect(check(buildVat(measures))).toEqual(["NORMAL"]);
	});

	it("ignores the rate between two readings an hour apart", () => {
		const vat = buildVat([
			...daily([20, 17]),
			{ hours: 25, mustWeight: 16.5 },
			{ hours: 48, mustWeight: 14 },
		]);
		expect(check(vat)).toEqual(["NORMAL"]);
	});

	it("stays stopped when one more reading follows within the hour", () => {
		const vat = buildVat([
			...daily([20, 14, 8, 5, 5]),
			{ hours: 97, mustWeight: 5 },
		]);
		expect(check(vat)).toEqual(["STUCK"]);
	});

	it("starts from the reading typed first when two have the same time", () => {
		const vat = buildVat([
			{ hours: 0, mustWeight: 21 },
			{ hours: 0, mustWeight: 20 },
			{ hours: 48, mustWeight: 20 },
		]);
		// From 20 it would be "not started".
		expect(check(vat)).toEqual(["STUCK"]);
	});

	it.each([
		["normal", [1.09, 1.082, 1.065], "NORMAL"],
		["not started", [1.09, 1.09, 1.09], "NOT_STARTED"],
		["slowing", [1.09, 1.07, 1.05, 1.046], "SLOWING"],
		["stopped", [1.09, 1.06, 1.03, 1.03], "STUCK"],
		["finished", [1.09, 1.04, 0.994, 0.994], "FINISHED"],
	])("gives the same status in every unit: %s", (_, densities, status) => {
		// As typed from a hydrometer, with the decimals it shows.
		const decimals = { BABO: 1, BRIX: 1, OECHSLE: 0, DENSITY: 3 };
		const statuses = Object.values(MustWeightUnit).map((mustWeightUnit) =>
			check(
				buildVat(
					daily(
						densities.map((density) =>
							Number(
								densityToMustWeight(density, mustWeightUnit).toFixed(
									decimals[mustWeightUnit],
								),
							),
						),
					),
					{ mustWeightUnit },
				),
			),
		);
		expect(statuses).toEqual([[status], [status], [status], [status]]);
	});
});

describe("temperature and pH", () => {
	it.each([
		[WineColor.WHITE, 11.9, "TOO_COLD"],
		[WineColor.WHITE, 12, "NORMAL"],
		[WineColor.WHITE, 18, "NORMAL"],
		[WineColor.WHITE, 18.1, "TOO_HOT"],
		[WineColor.ROSE, 13.9, "TOO_COLD"],
		[WineColor.ROSE, 20, "NORMAL"],
		[WineColor.ROSE, 20.1, "TOO_HOT"],
		[WineColor.RED, 19.9, "TOO_COLD"],
		[WineColor.RED, 30, "NORMAL"],
		[WineColor.RED, 30.1, "TOO_HOT"],
		[WineColor.RED, 32, "TOO_HOT"],
		[WineColor.RED, 33, "FAR_TOO_HOT"],
	])("%s at %d °C: %s", (color, temperatureC, status) => {
		const vat = buildVat(
			[
				{ hours: 0, mustWeight: 20 },
				{ hours: 24, mustWeight: 17, temperatureC },
			],
			{ color },
		);
		expect(check(vat)).toEqual([status]);
	});

	it.each([
		[3.01, "NORMAL"],
		[3, "LOW_PH"],
	])("pH %d: %s", (ph, status) => {
		const vat = buildVat([
			{ hours: 0, mustWeight: 20, ph },
			{ hours: 24, mustWeight: 17 },
		]);
		expect(check(vat)).toEqual([status]);
	});

	it("notes the low activity of a white below 15 °C, until it is finished", () => {
		const getNote = (color: WineColor, mustWeights: number[], last: number) =>
			hasLowActivity(
				buildVat([...daily(mustWeights), { hours: 240, temperatureC: last }], {
					color,
				}),
				atHour(240),
			);
		expect(getNote(WineColor.WHITE, [20, 17], 14)).toBe(true);
		expect(getNote(WineColor.WHITE, [20, 17], 15)).toBe(false);
		// Already "too cold".
		expect(getNote(WineColor.WHITE, [20, 17], 11.9)).toBe(false);
		expect(getNote(WineColor.WHITE, [20, 5, -1.5, -1.5], 14)).toBe(false);
		expect(getNote(WineColor.RED, [20, 17], 14)).toBe(false);
	});
});

describe("several at once", () => {
	const stuck = daily([20, 14, 8, 5, 5]);
	const finished = daily([20, 12, 5, -1.5, -1.5]);

	it("keeps every problem, the most urgent first", () => {
		const vat = buildVat([...stuck, { hours: 100, temperatureC: 33, ph: 2.9 }]);
		expect(check(vat)).toEqual(["FAR_TOO_HOT", "STUCK", "LOW_PH"]);
	});

	it("says too few readings only when there is nothing else to say", () => {
		const vat = buildVat([{ hours: 0, mustWeight: -1, temperatureC: 31 }]);
		expect(check(vat)).toEqual(["TOO_HOT"]);
	});

	it("forgets cold and pH, not heat, once probably finished", () => {
		const cold = { hours: 100, temperatureC: 15, ph: 2.9 };
		const hot = { hours: 100, temperatureC: 31 };
		expect(check(buildVat([...finished, cold]))).toEqual(["FINISHED"]);
		expect(check(buildVat([...finished, hot]))).toEqual([
			"TOO_HOT",
			"FINISHED",
		]);
	});
});

describe("needsChecking", () => {
	it("leaves out the vats that are waiting, fermenting, normal or probably finished", () => {
		expect(needsChecking(["WAITING"])).toBe(false);
		expect(needsChecking(["TOO_COLD", "WAITING"])).toBe(true);
		expect(needsChecking(["NOT_STARTED"])).toBe(true);
		expect(needsChecking(["FERMENTING"])).toBe(false);
		expect(needsChecking(["NORMAL"])).toBe(false);
		expect(needsChecking(["FINISHED"])).toBe(false);
		expect(needsChecking(["TOO_HOT", "FINISHED"])).toBe(true);
		expect(needsChecking(["LOW_PH"])).toBe(true);
		expect(needsChecking(["TOO_FEW_READINGS"])).toBe(true);
	});
});

describe("isWaitingToStart", () => {
	it("is true until the start, however long it takes", () => {
		expect(isWaitingToStart(["TOO_COLD", "WAITING"])).toBe(true);
		expect(isWaitingToStart(["NOT_STARTED"])).toBe(true);
		expect(isWaitingToStart(["FERMENTING"])).toBe(false);
		expect(isWaitingToStart(["TOO_FEW_READINGS"])).toBe(false);
	});
});

describe("compareUrgency", () => {
	it("puts the vat with the most urgent status first", () => {
		const vats: FermentationStatus[][] = [
			["TOO_FEW_READINGS"],
			["SLOWING", "LOW_PH"],
			["FAR_TOO_HOT"],
			["STUCK"],
		];
		expect(vats.sort(compareUrgency)).toEqual([
			["FAR_TOO_HOT"],
			["STUCK"],
			["SLOWING", "LOW_PH"],
			["TOO_FEW_READINGS"],
		]);
	});
});
