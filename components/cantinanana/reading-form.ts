import type { MustWeightUnit } from "@prisma/client";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { toMustWeightInput, toNumberInput } from "@/lib/cantinanana/format";
import { parseDecimal } from "@/lib/cantinanana/parse-number";
import type { Locale } from "@/lib/i18n/locale";

export type VatReading = FermentationDetail["readings"][number];

/** What the dialog's number fields hold when it opens. */
export const getReadingForm = (
	reading: VatReading | undefined,
	unit: MustWeightUnit,
	locale: Locale,
) => ({
	mustWeight: toMustWeightInput(reading?.mustWeight, unit, locale),
	temperature: toNumberInput(reading?.temperatureC, locale),
	ph: toNumberInput(reading?.ph, locale),
	sugar: toNumberInput(reading?.sugarGL, locale),
});

export type ReadingForm = ReturnType<typeof getReadingForm>;

/** The answers, as `readingSchema` reads them. */
export const toReadingAnswers = (form: ReadingForm, measuredAt: Date) => ({
	measuredAt,
	mustWeight: parseDecimal(form.mustWeight),
	temperatureC: parseDecimal(form.temperature),
	ph: parseDecimal(form.ph),
	sugarGL: parseDecimal(form.sugar),
});
