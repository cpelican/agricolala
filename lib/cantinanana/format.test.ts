import { expect, test } from "vitest";
import { formatAgo } from "./format";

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
