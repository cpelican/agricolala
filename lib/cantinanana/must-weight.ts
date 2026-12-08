import { MustWeightUnit } from "@prisma/client";

// Must-weight units, all converted through density (D1 in design-docs/fermentation.md).
// Formulas from its research section "Measuring sugar: units and the end of fermentation":
// - °Oe = (density − 1) × 1000
// - °Oe = °KMW × (4.54 + 0.022 × °KMW), where °KMW is °Babo
//   (German Wikipedia, "Klosterneuburger Mostwaage")
// - density = 1 + °Brix / (258.6 − 227.1 × °Brix / 258.2) (Brewer's Friend)
// Below 0 the Babo and Brix formulas are extrapolations.

const oechsleToDensity = (oechsle: number) => 1 + oechsle / 1000;
const densityToOechsle = (density: number) => (density - 1) * 1000;

const BABO_LINEAR = 4.54;
const BABO_QUADRATIC = 0.022;
const BRIX_OFFSET = 258.6;
const BRIX_SLOPE = 227.1 / 258.2;

const converters: Record<
	MustWeightUnit,
	{
		toDensity: (value: number) => number;
		fromDensity: (density: number) => number;
	}
> = {
	[MustWeightUnit.DENSITY]: {
		toDensity: (density) => density,
		fromDensity: (density) => density,
	},
	[MustWeightUnit.OECHSLE]: {
		toDensity: oechsleToDensity,
		fromDensity: densityToOechsle,
	},
	[MustWeightUnit.BABO]: {
		toDensity: (babo) =>
			oechsleToDensity(babo * (BABO_LINEAR + BABO_QUADRATIC * babo)),
		// The positive root of the formula above.
		fromDensity: (density) =>
			(Math.sqrt(
				BABO_LINEAR ** 2 + 4 * BABO_QUADRATIC * densityToOechsle(density),
			) -
				BABO_LINEAR) /
			(2 * BABO_QUADRATIC),
	},
	[MustWeightUnit.BRIX]: {
		toDensity: (brix) => 1 + brix / (BRIX_OFFSET - BRIX_SLOPE * brix),
		fromDensity: (density) =>
			(BRIX_OFFSET * (density - 1)) / (1 + BRIX_SLOPE * (density - 1)),
	},
};

export const mustWeightToDensity = (value: number, unit: MustWeightUnit) =>
	converters[unit].toDensity(value);

export const densityToMustWeight = (density: number, unit: MustWeightUnit) =>
	converters[unit].fromDensity(density);

/** Density is often written without the decimal point: 1090 is 1.090. Other units stay as typed. */
export function normalizeMustWeight(value: number, unit: MustWeightUnit) {
	return unit === MustWeightUnit.DENSITY && value >= 900 ? value / 1000 : value;
}

// Wider than any must or dry wine (about 1.130 to 0.990): only stops typing mistakes,
// such as a density typed on a vat read in °Babo.
const MIN_DENSITY = 0.97;
const MAX_DENSITY = 1.2;

export function isPlausibleMustWeight(value: number, unit: MustWeightUnit) {
	return (
		value >= densityToMustWeight(MIN_DENSITY, unit) &&
		value <= densityToMustWeight(MAX_DENSITY, unit)
	);
}
