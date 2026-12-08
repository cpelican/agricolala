import type { Page } from "@playwright/test";
import {
	answerRequiredQuestions,
	daysAgo,
	getAdditions,
} from "./support/cantinanana-vats";
import { expect, test } from "./support/test";

/** A spontaneous, biodynamic red that went into the vat some days ago. */
async function createVat(page: Page, name: string, days: number) {
	const questions = await answerRequiredQuestions(page, name);
	await expect(
		questions.getByRole("radio", { name: "Spontaneous" }),
	).toBeChecked();
	await expect(
		questions.getByRole("radio", { name: "Biodynamic" }),
	).toBeChecked();
	await questions.getByLabel("Grapes picked on").fill(daysAgo(days));
	await questions
		.getByLabel("When did the must go into the vat?")
		.fill(daysAgo(days));
	await questions.getByRole("button", { name: "Continue" }).click();
	await page
		.getByRole("dialog", { name: "Add details" })
		.getByRole("button", { name: "Skip" })
		.click();
	await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function addReading(page: Page, mustWeight: string, at?: string) {
	await page.getByRole("button", { name: "Add reading" }).click();
	const dialog = page.getByRole("dialog", { name: "New reading" });
	await dialog.getByLabel("Must weight").fill(mustWeight);
	await dialog.getByLabel("Temperature").fill("25");
	if (at) {
		await dialog.getByLabel("Date and time").fill(at);
	}
	await dialog.getByRole("button", { name: "Save" }).click();
	await expect(dialog).toBeHidden();
}

test("records yeast hulls from an advice, with the grams to weigh", async ({
	page,
}) => {
	await createVat(page, "Vat 1", 3);
	await expect(
		page.getByText("Consider argon to protect the must"),
	).toBeVisible();

	await addReading(page, "17", `${daysAgo(1)}T12:00`);
	await addReading(page, "14");
	await expect(
		page.getByText("The last must weight is inside the normal band."),
	).toBeVisible();
	await expect(
		page.getByText("Good moment for air and yeast hulls"),
	).toBeVisible();
	await expect(page.getByText("Within Demeter")).toBeVisible();
	await expect(page.getByText("EU limit: 40 g/hL")).toBeVisible();

	// The volume is missing: asked where the advice needs it.
	await page.getByLabel("Volume in the vat").fill("1200");
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("For 1,200 L: 240–480 g.")).toBeVisible();

	await page.getByRole("button", { name: "Record: Yeast hulls" }).click();
	const dialog = page.getByRole("dialog", { name: "Record: Yeast hulls" });
	await expect(dialog.getByRole("radio")).toHaveCount(0);
	await dialog.getByLabel("Dose").fill("20");
	await dialog.getByRole("button", { name: "Save" }).click();
	await expect(dialog).toBeHidden();
	await expect(
		getAdditions(page).filter({ hasText: "Yeast hulls" }),
	).toContainText("20 g/hL");
	// Only the air is left to consider.
	await expect(page.getByText("Good moment to aerate the must")).toBeVisible();
	await expect(page.getByText("Show non-biodynamic options")).toHaveCount(0);
});

test("shows the non-biodynamic options only after the warning, and following one makes the vat organic", async ({
	page,
}) => {
	await createVat(page, "Vat 2", 6);
	await expect(page.getByRole("list", { name: "Status" })).toContainText(
		"Not started",
	);
	const options = page.getByRole("region", { name: "Non-biodynamic options" });
	const rules = page.getByRole("definition").filter({
		hasText: /^(Biodynamic|Organic)$/,
	});
	const optIn = async () => {
		await page
			.getByRole("button", { name: "Show non-biodynamic options" })
			.click();
		const warning = page.getByRole("alertdialog", {
			name: "These options are not biodynamic",
		});
		await expect(warning).toContainText("loses Demeter certification");
		const confirm = warning.getByRole("button", { name: "Show the options" });
		await expect(confirm).toBeDisabled();
		await warning.getByRole("checkbox", { name: "I understand" }).click();
		await confirm.click();
		await expect(warning).toBeHidden();
		await expect(options).toBeVisible();
	};
	await expect(options).toHaveCount(0);
	await expect(page.getByText("Consider selected organic yeast")).toHaveCount(
		0,
	);

	await optIn();
	await expect(rules).toHaveText("Biodynamic");
	await options
		.getByRole("button", { name: "Hide non-biodynamic options" })
		.click();
	await expect(options).toHaveCount(0);

	await optIn();
	await options.getByRole("button", { name: "Record: Yeast" }).click();
	const dialog = page.getByRole("dialog", { name: "Record: Yeast" });
	await expect(dialog).toContainText("the vat becomes organic");
	await dialog.getByLabel("Product").fill("Yeast A");
	await dialog.getByRole("button", { name: "Save" }).click();
	await expect(dialog).toBeHidden();
	await expect(rules).toHaveText("Organic");
	await expect(getAdditions(page)).toContainText(["Yeast A"]);
	await expect(options).toHaveCount(0);
});
