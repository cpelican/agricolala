import { MustWeightUnit } from "@prisma/client";
import { expect, test } from "vitest";
import { getReadingForm, toReadingAnswers } from "./reading-form";

const measuredAt = new Date("2026-09-20T10:00:00Z");

test("saves an unchanged reading as it was, without the measures it lacks", () => {
	const reading = {
		id: "reading",
		measuredAt,
		mustWeight: -1.2,
		temperatureC: 20.5,
		ph: null,
		sugarGL: null,
	};
	const form = getReadingForm(reading, MustWeightUnit.BABO, "fr");
	expect(form).toMatchObject({ temperature: "20,5", ph: "", sugar: "" });
	expect(toReadingAnswers(form, measuredAt)).toEqual({
		measuredAt,
		mustWeight: -1.2,
		temperatureC: 20.5,
		ph: undefined,
		sugarGL: undefined,
	});
});

test("starts empty for a new reading", () => {
	expect(getReadingForm(undefined, MustWeightUnit.DENSITY, "en")).toEqual({
		mustWeight: "",
		temperature: "",
		ph: "",
		sugar: "",
	});
});
