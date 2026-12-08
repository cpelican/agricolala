import { describe, expect, it } from "vitest";
import { getPiedDeCuveReminder } from "./pied-de-cuve-reminder";

describe("pied de cuve reminder", () => {
	// 100 days later: 13 September.
	const flowering = { observedAt: new Date("2026-06-05T12:00:00Z") };
	const harvestOn = new Date("2026-09-13T12:00:00Z");

	it.each([
		{
			when: "more than 14 days before",
			now: "2026-08-30T11:59:00Z",
			due: false,
		},
		{ when: "14 days before", now: "2026-08-30T12:00:00Z", due: true },
		{ when: "on the estimated day", now: "2026-09-13T12:00:00Z", due: true },
		{ when: "after it", now: "2026-09-13T12:01:00Z", due: false },
	])("$when the harvest: $due", ({ now, due }) => {
		expect(getPiedDeCuveReminder(flowering, new Date(now))).toEqual(
			due ? { harvestOn } : null,
		);
	});

	it("needs a flowering", () => {
		expect(
			getPiedDeCuveReminder(null, new Date("2026-09-01T12:00:00Z")),
		).toBeNull();
	});
});
