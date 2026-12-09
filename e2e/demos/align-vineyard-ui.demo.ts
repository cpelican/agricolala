import { addTreatmentFromDialog } from "../support/add-treatment";
import { expect, test } from "../support/demo";
import {
	seedE2eDataNoParcels,
	seedE2eDataOneParcel,
	seededParcel,
} from "../support/e2e-data";

/** A past day, as a date field wants it. */
function daysAgo(days: number) {
	const date = new Date();
	date.setDate(date.getDate() - days);
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

test("treatment form", async ({ demo, page }) => {
	await page.goto("/en/treatments");
	const completed = page.getByRole("heading", { name: /Completed/ });
	await expect(completed).toBeVisible();
	await demo.screenshot("treatments-list");

	await demo.gif("add-treatment", async () => {
		await demo.hold();
		await addTreatmentFromDialog(page, {
			productName: "Pasta cafaro",
			dose: 50,
			expectedUnit: "g",
			stageLabel: "Small berries",
		});
		await expect(completed).toHaveText(/5/);
		await demo.hold();
	});

	await page.getByRole("button", { name: "New treatment" }).click();
	const form = page.getByRole("dialog", { name: "New treatment" });
	await form.getByText("Select parcel").click();
	await page
		.getByRole("option", { name: new RegExp(seededParcel.name) })
		.click();
	await form.getByText("Select product").click();
	await page.getByRole("option", { name: "Pasta cafaro" }).click();
	await form.getByLabel("Dose").fill("50");
	await demo.screenshot("treatment-form-top");
	await form.getByLabel("Water").scrollIntoViewIfNeeded();
	await demo.screenshot("treatment-form-bottom");

	await form.getByRole("button", { name: "Cancel" }).click();
	await expect(form).toBeHidden();

	await page.getByRole("button", { name: "Export" }).click();
	const exportForm = page.getByRole("dialog", { name: "Export to Excel" });
	await expect(
		exportForm.getByRole("radio", { name: String(new Date().getFullYear()) }),
	).toBeChecked();
	await demo.screenshot("export-form");
});

test("treatment form in French", async ({ demo, page }) => {
	await page.goto("/fr/treatments");
	await page.getByRole("button", { name: "Nouveau traitement" }).click();
	const form = page.getByRole("dialog", { name: "Nouveau traitement" });
	await form.getByRole("button", { name: "Enregistrer le traitement" }).click();
	await expect(form.getByRole("alert").first()).toBeVisible();
	await demo.screenshot("treatment-form-fr-errors");
});

test("no treatments", async ({ demo, page }) => {
	await seedE2eDataOneParcel();
	await page.goto("/en/treatments");
	await expect(
		page.getByRole("heading", { name: "No treatments yet" }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: "New treatment" }),
	).toHaveCount(1);
	await demo.screenshot("treatments-empty");

	await seedE2eDataNoParcels();
	await page.reload();
	await expect(page.getByRole("link", { name: "Add a parcel" })).toBeVisible();
	await demo.screenshot("treatments-no-parcels");
});

test("vats", async ({ demo, page }) => {
	await page.goto("/en/cantinanana");
	await expect(page.getByRole("heading", { name: "No vats yet" })).toBeVisible();
	await demo.screenshot("vats-empty");

	await page.getByRole("button", { name: "New vat" }).click();
	const questions = page.getByRole("dialog", { name: "New vat" });
	await questions.getByLabel("Name of the vat").fill("Sangiovese 1");
	await questions.getByRole("radio", { name: "Red" }).click();
	await questions.getByLabel("Grapes picked on").fill(daysAgo(1));
	await questions.getByLabel("Must weight").fill("21,5");
	await questions.getByLabel("Temperature").fill("20");
	await questions.getByRole("button", { name: "Continue" }).click();
	await page
		.getByRole("dialog", { name: "Add details" })
		.getByRole("button", { name: "Skip" })
		.click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Sangiovese 1" }),
	).toBeVisible();

	await page.goto("/en/cantinanana");
	await expect(page.getByRole("link", { name: "Sangiovese 1" })).toBeVisible();
	await expect(
		page.getByText(`Season ${new Date().getFullYear()}`, { exact: true }),
	).toBeVisible();
	await demo.screenshot("vats-list");
});

test("update stage", async ({ demo, page }) => {
	await page.goto("/en/parcels");
	await page
		.getByRole("main")
		.getByRole("button", { name: "Update stage" })
		.first()
		.click();
	const form = page.getByRole("dialog", { name: "Update stage" });
	await form.getByRole("radio", { name: "Flowering" }).click();
	await demo.screenshot("update-stage");
});
