import { FermentationMode, WineColor } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { DRY_DENSITY, getNormalBand } from "./fermentation-reference";

const FIRST_DENSITY = 1.09;

describe("getNormalBand", () => {
	it.each([
		[WineColor.WHITE, FermentationMode.INOCULATED, 2, 10, 42],
		[WineColor.WHITE, FermentationMode.PIED_DE_CUVE, 3, 10, 45],
		[WineColor.WHITE, FermentationMode.SPONTANEOUS, 5, 10, 49],
		[WineColor.ROSE, FermentationMode.INOCULATED, 2, 10, 42],
		[WineColor.ROSE, FermentationMode.PIED_DE_CUVE, 3, 10, 45],
		[WineColor.ROSE, FermentationMode.SPONTANEOUS, 5, 10, 49],
		[WineColor.RED, FermentationMode.INOCULATED, 2, 7, 14],
		[WineColor.RED, FermentationMode.PIED_DE_CUVE, 3, 7, 17],
		[WineColor.RED, FermentationMode.SPONTANEOUS, 5, 7, 21],
	])("%s, %s: starts by day %i, dry between day %i and day %i", (color, mode, delay, fastest, slowest) => {
		const band = getNormalBand({ color, mode }, FIRST_DENSITY);

		expect(band[0]).toEqual({
			day: 0,
			fastest: FIRST_DENSITY,
			slowest: FIRST_DENSITY,
		});
		const firstDay = (isReached: (point: (typeof band)[number]) => boolean) =>
			band.find(isReached)?.day;
		// The last point before the slowest curve drops.
		expect(band.findLast((point) => point.slowest === FIRST_DENSITY)?.day).toBe(
			delay,
		);
		expect(
			firstDay((point) => point.fastest <= DRY_DENSITY + 1e-9),
		).toBeCloseTo(fastest);
		expect(
			firstDay((point) => point.slowest <= DRY_DENSITY + 1e-9),
		).toBeCloseTo(slowest);
		expect(band.at(-1)?.day).toBeCloseTo(slowest);
		expect(band.every((point) => point.fastest <= point.slowest)).toBe(true);
	});

	it("follows the reference shape: 53 % of the drop halfway", () => {
		const band = getNormalBand(
			{ color: WineColor.WHITE, mode: FermentationMode.INOCULATED },
			1.095,
		);
		expect(band.find(({ day }) => day === 5)?.fastest).toBeCloseTo(1.042);
	});

	it("is empty when the first must weight is already that of a dry wine", () => {
		const vat = { color: WineColor.RED, mode: FermentationMode.INOCULATED };
		expect(getNormalBand(vat, DRY_DENSITY)).toEqual([]);
		expect(getNormalBand(vat, 0.992)).toEqual([]);
	});
});
