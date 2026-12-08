import type { Page } from "@playwright/test";
import { expectCantinananaHome } from "./support/app-switcher";
import { getChartSummary, getDataset } from "./support/chart";
import { expect, test } from "./support/test";

/** A past day, as a date field wants it. */
function daysAgo(days: number) {
	const date = new Date();
	date.setDate(date.getDate() - days);
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The list of additions, not their markers on the curve. */
const getAdditions = (page: Page) =>
	page.getByRole("list", { name: "Additions" }).getByRole("listitem");

async function answerRequiredQuestions(page: Page, name: string) {
	await page.goto("/en/cantinanana");
	await page.getByRole("button", { name: "New vat" }).click();
	const questions = page.getByRole("dialog", { name: "New vat" });
	await questions.getByLabel("Name of the vat").fill(name);
	await questions.getByRole("radio", { name: "Red" }).click();
	await questions.getByLabel("Grapes picked on").fill(daysAgo(1));
	await questions.getByLabel("Must weight").fill("21,5");
	await questions.getByLabel("Temperature").fill("20");
	return questions;
}

test("creates a vat, then adds, edits and deletes a reading and adds an addition", async ({
	page,
}) => {
	const questions = await answerRequiredQuestions(page, "Vat 1");
	await expect(
		questions.getByRole("radio", { name: "Spontaneous" }),
	).toBeChecked();
	await expect(
		questions.getByRole("radio", { name: "Biodynamic" }),
	).toBeChecked();
	await expect(questions.getByRole("radio", { name: "°Babo" })).toBeChecked();
	// A double tap must not also press "Create the vat", which takes the same place.
	await questions.getByRole("button", { name: "Continue" }).dblclick();

	const details = page.getByRole("dialog", { name: "Add details" });
	await expect(details.getByLabel("Volume in the vat")).toBeVisible();
	// Only for the other modes.
	await expect(details.getByLabel("Which yeast?")).toHaveCount(0);
	await expect(details.getByLabel("Pied de cuve started on")).toHaveCount(0);
	await details.getByRole("button", { name: "Skip" }).click();

	await expect(page).toHaveURL(/\/en\/cantinanana\/fermentations\/\w+$/);
	await expect(
		page.getByRole("heading", { level: 1, name: "Vat 1" }),
	).toBeVisible();
	const readings = page.getByRole("table").locator("tbody").getByRole("row");
	await expect(readings).toHaveCount(1);
	await expect(readings.first()).toContainText("21.5");

	// Add: an empty reading is refused, a must weight below zero is not.
	await page.getByRole("button", { name: "Add reading" }).click();
	const newReading = page.getByRole("dialog", { name: "New reading" });
	await newReading.getByRole("button", { name: "Save" }).click();
	await expect(
		newReading.getByText("Fill in at least one measure"),
	).toBeVisible();
	await newReading.getByLabel("Must weight").fill("1.2");
	await newReading
		.getByRole("button", { name: "Change the sign (+/−)" })
		.click();
	await newReading.getByRole("button", { name: "Save" }).click();
	await expect(newReading).toBeHidden();
	await expect(readings).toHaveCount(2);
	await expect(readings.first()).toContainText("-1.2");

	// Edit
	await readings.first().getByRole("button", { name: /^Edit/ }).click();
	const editReading = page.getByRole("dialog", { name: "Edit reading" });
	await expect(editReading.getByLabel("Must weight")).toHaveValue("-1.2");
	await editReading.getByLabel("Must weight").fill("18,4");
	await editReading.getByRole("button", { name: "Save" }).click();
	await expect(editReading).toBeHidden();
	await expect(readings.first()).toContainText("18.4");

	// Delete
	await readings.first().getByRole("button", { name: /^Edit/ }).click();
	await editReading.getByRole("button", { name: "Delete" }).click();
	await page
		.getByRole("alertdialog", { name: "Delete this reading?" })
		.getByRole("button", { name: "Delete" })
		.click();
	await expect(editReading).toBeHidden();
	await expect(readings).toHaveCount(1);
	await expect(readings.first()).toContainText("21.5");

	await page.getByRole("button", { name: "Record an addition" }).click();
	const newAddition = page.getByRole("dialog", { name: "New addition" });
	await newAddition.getByRole("radio", { name: "Yeast hulls" }).click();
	await newAddition.getByLabel("Dose").fill("30");
	await newAddition.getByRole("button", { name: "Save" }).click();
	await expect(newAddition).toBeHidden();
	await expect(
		getAdditions(page).filter({ hasText: "Yeast hulls" }),
	).toContainText("30 g/hL");

	await page.getByRole("main").getByRole("link", { name: "Vats" }).click();
	await expectCantinananaHome(page);
	await expect(
		page.getByRole("main").getByRole("link", { name: /Vat 1/ }),
	).toContainText("21.5 °Babo · 20 °C");
});

test("asks about the yeast and saves metabisulfite as SO₂", async ({
	page,
}) => {
	const questions = await answerRequiredQuestions(page, "Vat 2");
	await questions.getByRole("radio", { name: "Selected yeast" }).click();
	await expect(
		questions.getByText("Demeter does not allow selected yeast"),
	).toBeVisible();
	await questions.getByRole("radio", { name: "Organic" }).click();
	await questions.getByRole("button", { name: "Continue" }).click();

	const details = page.getByRole("dialog", { name: "Add details" });
	await details.getByLabel("How much yeast?").fill("20");
	await details.getByRole("radio", { name: "SO₂", exact: true }).click();
	await details.getByRole("radio", { name: "Metabisulfite" }).click();
	await details.getByLabel("Dose").fill("10");
	await expect(
		details.getByText("Saved as 5.76 g/hL of SO₂", { exact: false }),
	).toBeVisible();
	await details.getByRole("button", { name: "Create the vat" }).click();

	await expect(
		page.getByRole("heading", { level: 1, name: "Vat 2" }),
	).toBeVisible();
	const additions = getAdditions(page);
	await expect(additions).toHaveCount(2);
	await expect(additions.filter({ hasText: "Yeast" })).toContainText("20 g/hL");
	const so2 = additions.filter({ hasText: "SO₂" });
	await expect(so2).toContainText("5.76 g/hL");

	// Already SO₂: editing must not convert it again.
	await so2.getByRole("button", { name: /^Edit/ }).click();
	const editAddition = page.getByRole("dialog", { name: "Edit addition" });
	await expect(editAddition.getByLabel("Dose")).toHaveValue("5.76");
	await expect(
		editAddition.getByRole("radio", { name: "Metabisulfite" }),
	).toHaveCount(0);
	await editAddition.getByRole("button", { name: "Save" }).click();
	await expect(editAddition).toBeHidden();
	await expect(so2).toContainText("5.76 g/hL");
});

test("draws the curve and moves the vat between groups with its status", async ({
	page,
}) => {
	const questions = await answerRequiredQuestions(page, "Vat 3");
	await questions.getByLabel("Grapes picked on").fill(daysAgo(3));
	await questions.getByLabel("Fermentation started on").fill(daysAgo(3));
	await questions.getByRole("button", { name: "Continue" }).click();
	await page
		.getByRole("dialog", { name: "Add details" })
		.getByRole("button", { name: "Skip" })
		.click();

	const status = page.getByRole("list", { name: "Status" });
	const curve = page.getByRole("figure", {
		name: "Must weight and temperature by day",
	});
	await expect(status).toContainText("Too few readings");
	await expect(curve).toBeVisible();

	// Three days later: enough to say how it is going.
	await page.getByRole("button", { name: "Add reading" }).click();
	const newReading = page.getByRole("dialog", { name: "New reading" });
	await newReading.getByLabel("Must weight").fill("16");
	await newReading.getByLabel("Temperature").fill("25");
	await newReading.getByRole("button", { name: "Save" }).click();
	await expect(newReading).toBeHidden();
	await expect(status).toContainText("Normal");
	await expect(
		page.getByText("The last must weight is inside the normal band."),
	).toBeVisible();
	const summary = await getChartSummary(curve);
	expect(getDataset(summary, "Must weight")?.data).toEqual([21.5, 16]);
	expect(getDataset(summary, "Temperature")?.data).toEqual([20, 25]);

	await page.getByRole("main").getByRole("link", { name: "Vats" }).click();
	const normal = page.getByRole("region", { name: "Normal" });
	const toCheck = page.getByRole("region", { name: "To check" });
	await expect(toCheck).toHaveCount(0);
	await normal.getByRole("link", { name: /Vat 3/ }).click();

	// Too hot: the status changes, and the vat needs checking.
	await page
		.getByRole("button", { name: /^Edit the reading/ })
		.first()
		.click();
	const editReading = page.getByRole("dialog", { name: "Edit reading" });
	await editReading.getByLabel("Temperature").fill("33");
	await editReading.getByRole("button", { name: "Save" }).click();
	await expect(editReading).toBeHidden();
	await expect(status).toContainText("Much too hot");

	await page.getByRole("main").getByRole("link", { name: "Vats" }).click();
	await expect(toCheck.getByRole("link", { name: /Vat 3/ })).toContainText(
		"Much too hot",
	);
	await expect(normal).toHaveCount(0);
});
