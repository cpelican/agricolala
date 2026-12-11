import type { Page } from "@playwright/test";
import { expectNoA11yViolations } from "./support/accessibility";
import { expectCantinaHome } from "./support/app-switcher";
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

const getCard = (page: Page, name: string) =>
	page.getByRole("article").filter({ has: page.getByRole("link", { name }) });

async function answerRequiredQuestions(page: Page, name: string) {
	await page.goto("/en/cantina");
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

	await expect(page).toHaveURL(/\/en\/cantina\/fermentations\/\w+$/);
	await expect(
		page.getByRole("heading", { level: 1, name: "Vat 1" }),
	).toBeVisible();
	const readings = page.getByRole("table").locator("tbody").getByRole("row");
	await expect(readings).toHaveCount(1);
	await expect(readings.first()).toContainText("21.5");
	await expectNoA11yViolations(page);

	// Add: an empty reading is refused, a must weight below zero is not.
	await page.getByRole("button", { name: "Add reading" }).click();
	const newReading = page.getByRole("dialog", { name: "New reading" });
	await expectNoA11yViolations(page, newReading);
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
	await expectCantinaHome(page);
	await expect(getCard(page, "Vat 1")).toContainText("21.5 °Babo · 20 °C");
	await expectNoA11yViolations(page);
});

test("asks about the yeast and saves metabisulfite as SO₂", async ({
	page,
}) => {
	const questions = await answerRequiredQuestions(page, "Vat 2");
	await questions.getByRole("radio", { name: "Selected yeast" }).click();
	await expect(
		questions.getByText("Demeter does not allow selected yeast"),
	).toBeVisible();
	await expect(questions.getByRole("radio", { name: "Organic" })).toBeChecked();
	await expect(
		questions.getByRole("radio", { name: "Biodynamic" }),
	).toHaveCount(0);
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
	await questions
		.getByLabel("When did the must go into the vat?")
		.fill(daysAgo(3));
	await questions.getByRole("button", { name: "Continue" }).click();
	await page
		.getByRole("dialog", { name: "Add details" })
		.getByRole("button", { name: "Skip" })
		.click();

	const status = page.getByRole("list", { name: "Status" });
	const curve = page.getByRole("figure", {
		name: "Must weight and temperature by day",
	});
	await expect(status).toContainText("Waiting to start");
	await expect(curve).toBeVisible();

	const startButton = page.getByRole("button", { name: /^Mark as started/ });
	await expect(startButton).toBeVisible();

	// Three days later, a clear drop: it has started without a tap.
	await page.getByRole("button", { name: "Add reading" }).click();
	const newReading = page.getByRole("dialog", { name: "New reading" });
	await newReading.getByLabel("Must weight").fill("16");
	await newReading.getByLabel("Temperature").fill("25");
	await newReading.getByRole("button", { name: "Save" }).click();
	await expect(newReading).toBeHidden();
	await expect(status).toContainText("Normal");
	await expect(startButton).toHaveCount(0);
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
	await expect(toCheck.getByRole("article")).toContainText("Much too hot");
	await expect(normal).toHaveCount(0);
});

test("records the start from the card, undoes it, and corrects it on the vat's page", async ({
	page,
}) => {
	const questions = await answerRequiredQuestions(page, "Vat 4");
	await questions.getByRole("button", { name: "Continue" }).click();
	await page
		.getByRole("dialog", { name: "Add details" })
		.getByRole("button", { name: "Skip" })
		.click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Vat 4" }),
	).toBeVisible();
	await page.getByRole("main").getByRole("link", { name: "Vats" }).click();

	const card = getCard(page, "Vat 4");
	const startName = /^Mark as started\s*: Vat 4$/;
	const start = card.getByRole("button", { name: startName });
	const undo = card.getByRole("button", { name: /^Undo\s*: Vat 4$/ });
	await expect(card).toContainText("Waiting to start");
	await expect(card).toContainText("In the vat for");

	// A save that fails puts the vat back.
	await page.route("**/cantina", (route) =>
		route.request().method() === "POST" ? route.abort() : route.continue(),
	);
	await start.click();
	await expect(page.getByText("Could not save.").first()).toBeVisible();
	await expect(card).toContainText("Waiting to start");
	await page.unroute("**/cantina");

	// A double tap must not also press "Undo", which takes the same place.
	await start.dblclick();
	await expect(card).toContainText("Start recorded");
	await expect(card).toContainText("Fermenting");
	await expect(page).toHaveURL(/\/en\/cantina$/);

	await undo.click();
	await expect(start).toBeEnabled();
	await expect(card).toContainText("Waiting to start");
	await page.reload();
	await expect(card).toContainText("Waiting to start");

	await start.click();
	await expect(card).toContainText("Start recorded");
	await page.reload();
	await expect(card).toContainText("Fermenting");
	await expect(start).toHaveCount(0);

	// The rest of the card opens the vat.
	await card.getByText("21.5 °Babo · 20 °C").click({ force: true });
	await expect(page).toHaveURL(/\/en\/cantina\/fermentations\/\w+$/);
	const status = page.getByRole("list", { name: "Status" });
	await expect(status).toContainText("Fermenting");
	await expect(page.getByText("Fermentation started, day 0")).toBeVisible();

	const edit = page.getByRole("button", {
		name: "Edit the start of the fermentation",
	});
	const dialog = page.getByRole("dialog", {
		name: "Start of the fermentation",
	});
	await edit.click();
	await dialog.getByLabel("Date and time").fill(`${daysAgo(2)}T10:00`);
	await dialog.getByRole("button", { name: "Save" }).click();
	await expect(
		dialog.getByText("Choose the day the must went into the vat"),
	).toBeVisible();
	await dialog.getByLabel("Date and time").fill(`${daysAgo(0)}T00:00`);
	await dialog.getByRole("button", { name: "Save" }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByText(/Fermentation started: .*00:00/)).toBeVisible();

	await edit.click();
	await dialog.getByRole("button", { name: "Delete" }).click();
	await page
		.getByRole("alertdialog", { name: "Remove the recorded start?" })
		.getByRole("button", { name: "Delete" })
		.click();
	await expect(status).toContainText("Waiting to start");
	await expect(
		page.getByRole("button", { name: /^Mark as started\s*: Vat 4$/ }),
	).toBeVisible();
});

test("keeps keyboard focus when the start's and a reading's buttons go away", async ({
	page,
}) => {
	const questions = await answerRequiredQuestions(page, "Vat 7");
	await questions.getByRole("button", { name: "Continue" }).click();
	await page
		.getByRole("dialog", { name: "Add details" })
		.getByRole("button", { name: "Skip" })
		.click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Vat 7" }),
	).toBeVisible();

	const start = page.getByRole("button", {
		name: /^Mark as started\s*: Vat 7$/,
	});
	await start.press("Enter");
	await expect(
		page.getByRole("button", { name: /^Undo\s*: Vat 7$/ }),
	).toBeFocused();
	// "Undo" goes after 8 seconds: focus moves to what takes its place.
	const edit = page.getByRole("button", {
		name: "Edit the start of the fermentation",
	});
	await expect(edit).toBeFocused({ timeout: 15_000 });

	// Deleting the start takes "Edit the start" away: focus goes to the start button.
	await edit.press("Enter");
	await page
		.getByRole("dialog", { name: "Start of the fermentation" })
		.getByRole("button", { name: "Delete" })
		.press("Enter");
	await page
		.getByRole("alertdialog", { name: "Remove the recorded start?" })
		.getByRole("button", { name: "Delete" })
		.press("Enter");
	await expect(start).toBeFocused();

	// Deleting a reading takes its Edit button away: focus goes to the next reading's.
	await addReading(page, "18");
	const readings = page.getByRole("table").locator("tbody").getByRole("row");
	await expect(readings).toHaveCount(2);
	await readings.first().getByRole("button", { name: /^Edit/ }).press("Enter");
	await page
		.getByRole("dialog", { name: "Edit reading" })
		.getByRole("button", { name: "Delete" })
		.press("Enter");
	await page
		.getByRole("alertdialog", { name: "Delete this reading?" })
		.getByRole("button", { name: "Delete" })
		.press("Enter");
	await expect(readings).toHaveCount(1);
	await expect(
		readings.first().getByRole("button", { name: /^Edit/ }),
	).toBeFocused();
});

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

	await page.getByRole("button", { name: "Record an addition" }).click();
	const newAddition = page.getByRole("dialog", { name: "New addition" });
	await expect(newAddition.getByText("becomes organic")).toHaveCount(0);
	await newAddition.getByRole("radio", { name: "Yeast", exact: true }).click();
	await expect(newAddition.getByText("becomes organic")).toBeVisible();
	await newAddition.getByRole("button", { name: "Save" }).click();
	await expect(newAddition).toBeHidden();
	await expect(
		page.getByRole("definition").filter({ hasText: /^Organic$/ }),
	).toBeVisible();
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
