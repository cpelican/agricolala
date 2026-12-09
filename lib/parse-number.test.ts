import { expect, test } from "vitest";
import { parseDecimal, parseLitres } from "./parse-number";

test.each([
	["21,5", 21.5],
	["21.5", 21.5],
	["-1,2", -1.2],
	["−1.2", -1.2],
	[" 18 ", 18],
	["1090", 1090],
	["", undefined],
	["-", Number.NaN],
	["1.2.3", Number.NaN],
	["18 °C", Number.NaN],
])("parseDecimal(%j)", (text, expected) => {
	expect(parseDecimal(text)).toEqual(expected);
});

test.each([
	["1200", 1200],
	["1.200", 1200],
	["1,200", 1200],
	["1 200", 1200],
	["10.000", 10000],
	["225", 225],
	["22,5", 22.5],
	["0.500", 0.5],
	["", undefined],
])("parseLitres(%j)", (text, expected) => {
	expect(parseLitres(text)).toEqual(expected);
});
