import { describe, expect, it } from "vitest";
import { placeMarkers } from "./curve-plugins";

describe("placeMarkers", () => {
	it("keeps markers with enough room in the first row, above their line", () => {
		expect(placeMarkers([0, 19, 60])).toEqual([
			{ center: 0, row: 0 },
			{ center: 19, row: 0 },
			{ center: 60, row: 0 },
		]);
	});

	it("uses the second row, then moves the circles right, so that none overlap", () => {
		expect(placeMarkers([0, 5, 10, 15])).toEqual([
			{ center: 0, row: 0 },
			{ center: 5, row: 1 },
			{ center: 19, row: 0 },
			{ center: 24, row: 1 },
		]);
	});
});
