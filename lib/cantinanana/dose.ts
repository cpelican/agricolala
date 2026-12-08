import type { Locale } from "@/lib/i18n/locale";
import { formatNumber } from "./format";

/** A range of doses in g/hL; `min` and `max` are the same for a single dose. */
export interface Dose {
	min: number;
	max: number;
}

// Always down, so that a rounded dose never goes over a legal limit. `toFixed` removes
// floating-point noise first.
const roundDown = (value: number) => {
	const factor = value >= 10 ? 1 : 10;
	return Math.floor(Number((value * factor).toFixed(6))) / factor;
};

const formatRange = ({ min, max }: Dose, locale: Locale) =>
	min === max
		? formatNumber(min, locale)
		: `${formatNumber(min, locale)}–${formatNumber(max, locale)}`;

export const formatDose = (dose: Dose, locale: Locale) =>
	`${formatRange(dose, locale)} g/hL`;

/** What to weigh for a vat: 20–40 g/hL in 1,200 L is 240–480 g. */
export const toGrams = ({ min, max }: Dose, litres: number): Dose => ({
	min: roundDown((min * litres) / 100),
	max: roundDown((max * litres) / 100),
});

export const formatGrams = (grams: Dose, locale: Locale) =>
	`${formatRange(grams, locale)} g`;
