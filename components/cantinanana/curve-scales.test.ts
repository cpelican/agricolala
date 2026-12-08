import { WineColor } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { getAxes } from "./curve-scales";

const at = (mustWeight: number | null, temperatureC: number | null) => ({
	day: 0,
	measuredAt: new Date("2026-09-20T12:00:00Z"),
	mustWeight,
	temperatureC,
});

const getAxesOf = (points: ReturnType<typeof at>[]) =>
	getAxes({ points, band: [], markers: [], days: 7 }, WineColor.RED);

describe("getAxes", () => {
	it("keeps must weight above temperature when the chart shows both", () => {
		const { mustWeight, temperature } = getAxesOf([at(20, 22), at(5, 33)]);
		const getHeight = (
			axis: typeof mustWeight,
			value: "min" | "max",
		): number =>
			axis
				? (axis.shown[value] - axis.min) / (axis.max - axis.min)
				: Number.NaN;

		expect(getHeight(mustWeight, "max")).toBeCloseTo(1);
		expect(getHeight(temperature, "min")).toBeCloseTo(0);
		expect(getHeight(mustWeight, "min")).toBeGreaterThan(
			getHeight(temperature, "max"),
		);
		// Both the normal range and the readings outside it.
		expect(temperature?.shown.min).toBeLessThan(20);
		expect(temperature?.shown.max).toBeGreaterThan(33);
	});

	it("gives the whole chart to the only measure there is", () => {
		const onlyMustWeight = getAxesOf([at(20, null)]);
		expect(onlyMustWeight.temperature).toBeNull();
		expect(onlyMustWeight.mustWeight).toMatchObject(
			onlyMustWeight.mustWeight?.shown ?? {},
		);
		expect(onlyMustWeight.mustWeight?.min).toBeLessThan(20);

		const onlyTemperature = getAxesOf([at(null, 22)]);
		expect(onlyTemperature.mustWeight).toBeNull();
		expect(onlyTemperature.temperature?.min).toBeLessThan(20);
	});
});
