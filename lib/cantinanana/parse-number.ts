/**
 * Reads a number typed with a decimal point or comma ("21,5", "-1.2", "−1,2").
 * Returns undefined for an empty field and NaN, which no schema accepts, for anything else.
 */
export function parseDecimal(text: string): number | undefined {
	const trimmed = text.trim();
	if (!trimmed) {
		return undefined;
	}
	const normalized = trimmed.replace(/^−/, "-").replace(",", ".");
	return /^-?(\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
}

/** Litres, where "1.200", "1,200" and "1 200" mean twelve hundred, not 1.2. */
export function parseLitres(text: string): number | undefined {
	const trimmed = text.trim();
	return /^[1-9]\d{0,2}([.,\s'’]\d{3})+$/.test(trimmed)
		? Number(trimmed.replace(/\D/g, ""))
		: parseDecimal(trimmed);
}
