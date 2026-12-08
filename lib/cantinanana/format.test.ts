import { expect, test } from "vitest";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { formatAgo, formatTimeInVat } from "./format";

const now = new Date("2026-09-22T22:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

test.each([
	{ hours: 0, expected: "this minute" },
	{ hours: 0.5, expected: "30 minutes ago" },
	{ hours: 23, expected: "23 hours ago" },
	// Two calendar days back: never "yesterday".
	{ hours: 38, expected: "1 day ago" },
	{ hours: 49, expected: "2 days ago" },
])("formatAgo: $hours h", ({ hours, expected }) => {
	expect(formatAgo(hoursAgo(hours), now, "en")).toBe(expected);
});

test.each([
	{ hours: 0, isWaiting: true, expected: "In the vat for 1 minute" },
	{ hours: 5.5, isWaiting: true, expected: "In the vat for 5 hours" },
	{ hours: 49, isWaiting: true, expected: "In the vat for 2 days" },
	{ hours: 5.5, isWaiting: false, expected: "In the vat for 5 hours" },
	{ hours: 49, isWaiting: false, expected: "Day 2" },
])("formatTimeInVat: $hours h, waiting: $isWaiting", (row) => {
	expect(
		formatTimeInVat(
			hoursAgo(row.hours),
			row.isWaiting,
			now,
			"en",
			getDictionary("en").cantinanana,
		),
	).toBe(row.expected);
});
