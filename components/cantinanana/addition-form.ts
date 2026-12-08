import { FermentationAdditionKind } from "@prisma/client";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { hasDose, type So2Form } from "@/lib/cantinanana/fermentation-schemas";
import { toNumberInput } from "@/lib/cantinanana/format";
import { parseDecimal } from "@/lib/cantinanana/parse-number";
import type { Locale } from "@/lib/i18n/locale";

export type VatAddition = FermentationDetail["additions"][number];

export interface AdditionForm {
	kind: FermentationAdditionKind;
	productName: string;
	dose: string;
	so2Form: So2Form;
	isOrganic: boolean;
}

const emptyForm: AdditionForm = {
	kind: FermentationAdditionKind.YEAST_HULLS,
	productName: "",
	dose: "",
	so2Form: "SO2",
	isOrganic: false,
};

/** What the dialog's fields hold when it opens, for a saved addition or a new one. */
export const getAdditionForm = (
	addition: VatAddition | undefined,
	locale: Locale,
	prefilled: Partial<AdditionForm> = {},
): AdditionForm =>
	addition
		? {
				kind: addition.kind,
				productName: addition.productName ?? "",
				dose: toNumberInput(addition.dose, locale),
				so2Form: "SO2",
				isOrganic: addition.organic ?? false,
			}
		: { ...emptyForm, ...prefilled };

/** A saved dose is already converted to SO₂: asking what was weighed would convert it twice. */
export const hasSavedSo2Dose = (addition: VatAddition | undefined) =>
	addition?.kind === FermentationAdditionKind.SO2 && addition.dose !== null;

/** Clears the dose when its unit changes: 30 g/hL is not 30 % of the volume. */
export function changeKind(
	form: AdditionForm,
	kind: FermentationAdditionKind,
): AdditionForm {
	const isSameUnit =
		(form.kind === FermentationAdditionKind.PIED_DE_CUVE) ===
		(kind === FermentationAdditionKind.PIED_DE_CUVE);
	return { ...form, kind, dose: isSameUnit ? form.dose : "" };
}

/** The answers that apply to the kind, as `additionSchema` reads them. */
export const toAdditionAnswers = (
	{ kind, productName, dose, so2Form, isOrganic }: AdditionForm,
	addedAt: Date,
) => ({
	kind,
	addedAt,
	productName,
	dose: hasDose(kind) ? parseDecimal(dose) : undefined,
	so2Form: kind === FermentationAdditionKind.SO2 ? so2Form : undefined,
	organic: kind === FermentationAdditionKind.YEAST ? isOrganic : undefined,
});
