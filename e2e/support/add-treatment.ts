import { expect, type Page } from "@playwright/test";
import { additionalTreatmentProductGrams, seededParcel } from "./e2e-data";

interface TreatmentProductEntry {
	productName: string;
	dose: number;
	/** Unit the form should pick from the product ("g" or "ml"). */
	expectedUnit: "g" | "ml";
	/** Stage label to pick in "How do your vines look?" (left untouched if unset). */
	stageLabel?: string;
}

const defaultProductEntry: TreatmentProductEntry = {
	productName: "Pasta cafaro",
	dose: additionalTreatmentProductGrams,
	expectedUnit: "g",
};

export async function addTreatmentFromDialog(
	page: Page,
	{ productName, dose, expectedUnit, stageLabel } = defaultProductEntry,
) {
	await page.getByRole("button", { name: "New treatment" }).click();

	const dialog = page.getByRole("dialog", { name: "New treatment" });
	await expect(dialog).toBeVisible();
	await dialog.getByText("Select parcel").click();
	await page
		.getByRole("option", {
			name: new RegExp(seededParcel.name),
		})
		.click();
	await dialog.getByText("Select disease").click();
	await page.getByRole("option", { name: "Peronospora" }).click();
	await dialog.getByText("Select product").click();
	await page.getByRole("option", { name: productName }).click();
	// The unit follows the chosen product's dose unit.
	await expect(
		dialog
			.getByRole("radiogroup", { name: "Unit" })
			.getByRole("radio", { name: expectedUnit, exact: true }),
	).toBeChecked();
	await dialog.getByLabel("Dose").fill(String(dose));
	if (stageLabel) {
		await dialog.getByRole("radio", { name: stageLabel }).click();
		await expect(dialog.getByRole("radio", { name: stageLabel })).toBeChecked();
	}

	await dialog.getByRole("button", { name: "Save treatment" }).click();
	await expect(dialog).toBeHidden();
	await expect(
		page.getByText("Treatment added successfully", { exact: true }),
	).toBeVisible();
}
