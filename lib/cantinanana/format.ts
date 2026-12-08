import { type FermentationReading, MustWeightUnit } from "@prisma/client";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locale";

type CellarTexts = TranslationType["cantinanana"];

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const formatNumber = (
	value: number,
	locale: Locale,
	options: Intl.NumberFormatOptions = { maximumFractionDigits: 2 },
) => new Intl.NumberFormat(locale, options).format(value);

// Density is written with three decimals: 1.090, not 1.09.
const mustWeightDigits = (unit: MustWeightUnit) =>
	unit === MustWeightUnit.DENSITY
		? { minimumFractionDigits: 3, maximumFractionDigits: 4 }
		: { maximumFractionDigits: 2 };

/** The number alone, for a column or field that already names its unit. */
export const formatMustWeight = (
	value: number,
	unit: MustWeightUnit,
	locale: Locale,
) => formatNumber(value, locale, mustWeightDigits(unit));

// Saved numbers, back in the fields where they were typed: no thousands separator.
const inputOptions = { useGrouping: false, maximumFractionDigits: 4 };

export const toNumberInput = (
	value: number | null | undefined,
	locale: Locale,
) => (value == null ? "" : formatNumber(value, locale, inputOptions));

export const toMustWeightInput = (
	value: number | null | undefined,
	unit: MustWeightUnit,
	locale: Locale,
) =>
	value == null
		? ""
		: formatNumber(value, locale, {
				...inputOptions,
				minimumFractionDigits: unit === MustWeightUnit.DENSITY ? 3 : 0,
			});

/** "12.4 °Babo · 24 °C": the measures a reading has. */
export function formatReading(
	reading: Pick<
		FermentationReading,
		"mustWeight" | "temperatureC" | "ph" | "sugarGL"
	>,
	unit: MustWeightUnit,
	locale: Locale,
	texts: CellarTexts,
) {
	const { mustWeight, temperatureC, ph, sugarGL } = reading;
	return [
		mustWeight !== null &&
			(unit === MustWeightUnit.DENSITY
				? `${texts.units.DENSITY} ${formatMustWeight(mustWeight, unit, locale)}`
				: `${formatMustWeight(mustWeight, unit, locale)} ${texts.units[unit]}`),
		temperatureC !== null && `${formatNumber(temperatureC, locale)} °C`,
		ph !== null && `${texts.measures.ph} ${formatNumber(ph, locale)}`,
		sugarGL !== null && `${formatNumber(sugarGL, locale)} g/L`,
	]
		.filter((part) => part !== false)
		.join(" · ");
}

/** Full days since the start, the time axis of the fermentation: "Day 6". */
export function formatDay(startedAt: Date, now: Date, texts: CellarTexts) {
	const day = Math.floor((now.getTime() - startedAt.getTime()) / DAY_MS);
	return day < 1
		? texts.vats.startedToday
		: texts.vats.day.replace("{day}", String(day));
}

/** "3 hours ago", "2 days ago". Does not depend on the time zone, so the server can write it. */
export function formatAgo(date: Date, now: Date, locale: Locale) {
	const elapsed = Math.max(0, now.getTime() - date.getTime());
	if (elapsed >= DAY_MS) {
		// Full 24 hours, not calendar days: "1 day ago", since "yesterday" could be wrong.
		return new Intl.RelativeTimeFormat(locale).format(
			-Math.floor(elapsed / DAY_MS),
			"day",
		);
	}
	const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
	if (elapsed < HOUR_MS) {
		return relative.format(-Math.floor(elapsed / 60_000), "minute");
	}
	return relative.format(-Math.floor(elapsed / HOUR_MS), "hour");
}
