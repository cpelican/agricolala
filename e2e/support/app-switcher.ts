import { expect, type Page } from "@playwright/test";
import { expectNoVisibleErrors } from "./assertions";

/** Opens "Your apps" from the app's name in the header. */
export async function openAppSwitcher(page: Page, currentApp: string) {
	await expectNoVisibleErrors(page);
	await page
		.getByRole("banner")
		.getByRole("button", { name: currentApp })
		.click();
	const switcher = page.getByRole("dialog", { name: "Your apps" });
	await expect(switcher).toBeVisible();
	return switcher;
}

export async function expectCantinananaHome(page: Page) {
	await expect(page).toHaveURL(/\/en\/cantinanana$/);
	await expect(
		page.getByRole("heading", { level: 1, name: "Vats" }),
	).toBeVisible();
	await expect(
		page.getByRole("navigation").getByRole("link", { name: "Vats" }),
	).toHaveAttribute("aria-current", "page");
}
