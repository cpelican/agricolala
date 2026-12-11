import { expect, type Page } from "@playwright/test";
import { expectNoVisibleErrors } from "./assertions";

/** Opens the sections (Vineyard, Cellar) from Agricolala's name in the header. */
export async function openAppSwitcher(page: Page) {
	await expectNoVisibleErrors(page);
	await page
		.getByRole("banner")
		.getByRole("button", { name: "Agricolala" })
		.click();
	const switcher = page.getByRole("dialog", { name: "Sections" });
	await expect(switcher).toBeVisible();
	return switcher;
}

export async function expectCantinaHome(page: Page) {
	await expect(page).toHaveURL(/\/en\/cantina$/);
	await expect(
		page.getByRole("heading", { level: 1, name: "Vats" }),
	).toBeVisible();
	await expect(
		page.getByRole("navigation").getByRole("link", { name: "Vats" }),
	).toHaveAttribute("aria-current", "page");
}
