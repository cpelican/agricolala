import { FermentationMode, MustWeightUnit, WineColor } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { getBandPosition, getCurve } from "./fermentation-chart";

const filledAt = new Date("2026-09-20T12:00:00Z");
const onDay = (day: number) =>
	new Date(filledAt.getTime() + day * 24 * 60 * 60 * 1000);

const red = {
	color: WineColor.RED,
	mode: FermentationMode.INOCULATED,
	mustWeightUnit: MustWeightUnit.BABO,
	filledAt,
};

/** That red's readings, as [day, must weight, temperature], oldest first. */
const drawVat = (
	readings: [day: number, mustWeight: number | null, temperatureC?: number][],
) =>
	getCurve({
		...red,
		readings: readings
			.map(([day, mustWeight, temperatureC = null]) => ({
				measuredAt: onDay(day),
				mustWeight,
				temperatureC,
			}))
			.reverse(),
	});

describe("getCurve", () => {
	it("draws the morning of the day it was filled at day 0 and starts the band from it", () => {
		const { points, band } = drawVat([
			[-0.2, 21],
			[0, 20],
			[1, 18],
		]);
		expect(points.map(({ day }) => day)).toEqual([0, 0, 1]);
		expect(band[0].day).toBe(0);
		expect(band[0].slowest).toBeCloseTo(21);
	});

	it("starts the band from the reading typed first when two have the same time", () => {
		const { band } = drawVat([
			[0, 20],
			[0, 21],
		]);
		expect(band[0].fastest).toBeCloseTo(20);
	});

	it("starts the band from the first must weight, even when it came later", () => {
		const { points, band } = drawVat([
			[0, null, 22],
			[2, 19],
		]);
		expect(points.map(({ day }) => day)).toEqual([0, 2]);
		expect(band[0].day).toBe(0);
		expect(band[0].slowest).toBeCloseTo(19);
	});

	it("has nothing to draw without a must weight or a temperature", () => {
		expect(drawVat([])).toEqual({
			points: [],
			band: [],
			markers: [],
			start: null,
			days: 7,
		});
		expect(drawVat([[0, null]]).points).toEqual([]);
		expect(drawVat([[0, null, 22]]).band).toEqual([]);
	});

	it("reaches past the last reading", () => {
		expect(drawVat([[0, 20]]).days).toBe(7);
		expect(
			drawVat([
				[0, 20],
				[9.5, 4],
			]).days,
		).toBe(11);
	});
});

describe("getBandPosition", () => {
	it.each([
		["INSIDE", 1, 20],
		["INSIDE", 5, 10],
		["ABOVE", 10, 18],
		["BELOW", 2, 5],
		["INSIDE", 10, -2],
		["BELOW", 4, -2],
		["INSIDE", 30, -1.2],
		["ABOVE", 30, 5],
	])("%s: on day %d at %d °Babo", (position, day, mustWeight) => {
		expect(
			getBandPosition(
				drawVat([
					[0, 20],
					[day, mustWeight],
				]),
			),
		).toBe(position);
	});

	it("says nothing with only the reading the band starts from", () => {
		expect(getBandPosition(drawVat([]))).toBeNull();
		expect(
			getBandPosition(
				drawVat([
					[0, 20],
					[1, null, 22],
				]),
			),
		).toBeNull();
	});
});

describe("the recorded start", () => {
	const getStart = (startObservedAt: Date) => {
		const { start, days } = getCurve({ ...red, readings: [], startObservedAt });
		return { start, days };
	};

	it("is marked on its day, with room on the chart", () => {
		expect(getStart(onDay(2.5))).toEqual({ start: 2.5, days: 7 });
		expect(getStart(onDay(8.5))).toEqual({ start: 8.5, days: 10 });
	});

	it("is at day 0 when it came on the morning of the day it was filled", () => {
		expect(getStart(onDay(-0.2)).start).toBe(0);
	});
});

describe("additions", () => {
	it("get one number for each day, oldest first, and make room on the chart", () => {
		const { markers, days } = getCurve({
			...red,
			readings: [],
			additions: [
				{ addedAt: onDay(8.5), kind: "YEAST_HULLS" },
				{ addedAt: onDay(0.5), kind: "YEAST" },
				{ addedAt: onDay(0), kind: "SO2" },
				{ addedAt: onDay(-6), kind: "SO2" },
			],
		});
		expect(markers).toEqual([
			{ number: 1, day: 0, position: 0, kinds: ["SO2", "YEAST"] },
			{ number: 2, day: 8, position: 8.5, kinds: ["YEAST_HULLS"] },
		]);
		expect(days).toBe(10);
	});
});
