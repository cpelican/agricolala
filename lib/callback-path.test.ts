import { describe, expect, it } from "vitest";
import { getCallbackPath } from "./callback-path";

describe("getCallbackPath", () => {
	it.each([
		["/en/cantinanana", "/en/cantinanana"],
		["/it/parcels?year=2026#map", "/it/parcels?year=2026#map"],
		["/authors", "/authors"],
		// NextAuth's form after a failed Google sign-in.
		[
			"https://www.agricolala.eu/en/cantinanana?year=2026",
			"/en/cantinanana?year=2026",
		],
		["http://127.0.0.1:3002/en/cantinanana", "/en/cantinanana"],
		["https://www.agricolala.eu", "/"],
		// Another site's path opens on this site.
		["https://evil.example/en", "/en"],
	])("keeps the path of %s", (callbackUrl, expected) => {
		expect(getCallbackPath(callbackUrl)).toBe(expected);
	});

	it.each([
		undefined,
		"",
		"en/parcels",
		"https://",
		"https://evil.example//evil.example",
		"https://evil.example/\\evil.example",
		"https://www.agricolala.eu/api/auth/signout",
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
