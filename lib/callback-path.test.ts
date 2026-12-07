import { describe, expect, it } from "vitest";
import { getCallbackPath } from "./callback-path";

describe("getCallbackPath", () => {
	it.each([
		["/en/cantinanana", "/en/cantinanana"],
		["/it/parcels?year=2026#map", "/it/parcels?year=2026#map"],
		["/authors", "/authors"],
	])("keeps the path %s", (callbackUrl, expected) => {
		expect(getCallbackPath(callbackUrl)).toBe(expected);
	});

	it.each([
		undefined,
		"",
		"en/parcels",
		"https://evil.example/en",
		"//evil.example",
		"/\\evil.example",
		"/\t/evil.example",
		"/.//evil.example",
		"javascript:alert(1)",
		"/api/auth/signout",
		"/en/../api/auth/signout",
		"/auth/signin?callbackUrl=/en",
		"/api",
	])("falls back to home for %j", (callbackUrl) => {
		expect(getCallbackPath(callbackUrl)).toBe("/");
	});

	it("falls back to home when the parameter is repeated", () => {
		expect(getCallbackPath(["/en/parcels", "/en/profile"])).toBe("/");
	});
});
