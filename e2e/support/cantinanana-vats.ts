import type { Page } from "@playwright/test";

/** A past day, as a date field wants it. */
export function daysAgo(days: number) {
	const date = new Date();
	date.setDate(date.getDate() - days);
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The list of additions, not their markers on the curve. */
export const getAdditions = (page: Page) =>
	page.getByRole("list", { name: "Additions" }).getByRole("listitem");

/** Opens "New vat" and fills in a red picked yesterday, at 21.5 °Babo and 20 °C. */
export async function answerRequiredQuestions(page: Page, name: string) {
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
