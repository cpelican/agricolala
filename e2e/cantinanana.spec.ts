import { expectCantinananaHome, openAppSwitcher } from "./support/app-switcher";
import { expectDashboardLoaded } from "./support/assertions";
import { e2eUser } from "./support/e2e-data";
import { expectSignInPage } from "./support/error-pages";
import { clickMobileNavLink } from "./support/navigation";
import { mobileUse } from "./support/playwright-mobile";
import { expect, test } from "./support/test";

test("switches from Agricolala to Cantinanana and back, still signed in", async ({
	page,
}) => {
	await page.goto("/en");
	await expectDashboardLoaded(page);

	const fromAgricolala = await openAppSwitcher(page, "Agricolala");
	await expect(
		fromAgricolala.getByRole("link", { name: "Agricolala" }),
	).toHaveAttribute("aria-current", "true");
	await fromAgricolala.getByRole("link", { name: "Cantinanana" }).click();
	await expectCantinananaHome(page);
	await expect(fromAgricolala).toHaveCount(0);

	const fromCantinanana = await openAppSwitcher(page, "Cantinanana");
	await expect(
		fromCantinanana.getByRole("link", { name: "Cantinanana" }),
	).toHaveAttribute("aria-current", "true");
	await fromCantinanana.getByRole("link", { name: "Agricolala" }).click();
	await expect(page).toHaveURL(/\/en\/?$/);
	await expectDashboardLoaded(page);
});

test("shows the profile inside Cantinanana", async ({ page }) => {
	await page.goto("/en/cantinanana");
	await clickMobileNavLink(page, "Profile");

	await expect(page).toHaveURL(/\/en\/cantinanana\/profile$/);
	await expect(page.getByRole("main").getByText(e2eUser.email)).toBeVisible();

	await clickMobileNavLink(page, "Vats");
	await expectCantinananaHome(page);
});

test("goes straight to Agricolala's home from Cantinanana's menu", async ({
	page,
}) => {
	await page.goto("/en/cantinanana");
	await clickMobileNavLink(page, "Agricolala");

	await expect(page).toHaveURL(/\/en\/?$/);
	await expectDashboardLoaded(page);
});

test("brings a signed-out visitor back to Cantinanana after sign-in", async ({
	browser,
}) => {
	const guestContext = await browser.newContext({
		...mobileUse,
		storageState: { cookies: [], origins: [] },
	});
	const guestPage = await guestContext.newPage();

	await guestPage.goto("/en/cantinanana");
	await expectSignInPage(guestPage);
	await guestPage.getByPlaceholder("Email").fill(e2eUser.email);
	await guestPage.getByPlaceholder("Password").fill(e2eUser.password);
	await guestPage
		.getByRole("button", { name: "Sign in with credentials" })
		.click();

	await expectCantinananaHome(guestPage);
	await guestContext.close();
});
