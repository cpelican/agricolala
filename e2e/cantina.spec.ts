import { expectCantinaHome, openAppSwitcher } from "./support/app-switcher";
import { expectNoA11yViolations } from "./support/accessibility";
import { expectDashboardLoaded } from "./support/assertions";
import { signInWithCredentials } from "./support/demo-auth";
import { e2eUser } from "./support/e2e-data";
import { expectSignInPage } from "./support/error-pages";
import { clickMobileNavLink } from "./support/navigation";
import { mobileUse } from "./support/playwright-mobile";
import { expect, test } from "./support/test";

test("switches from the vineyard to the cellar and back, still signed in", async ({
	page,
}) => {
	await page.goto("/en");
	await expectDashboardLoaded(page);

	const fromVineyard = await openAppSwitcher(page);
	await expect(
		fromVineyard.getByRole("link", { name: "Vineyard" }),
	).toHaveAttribute("aria-current", "true");
	await fromVineyard.getByRole("link", { name: "Cellar" }).click();
	await expectCantinaHome(page);
	await expect(fromVineyard).toHaveCount(0);

	const fromCellar = await openAppSwitcher(page);
	await expect(
		fromCellar.getByRole("link", { name: "Cellar" }),
	).toHaveAttribute("aria-current", "true");
	await fromCellar.getByRole("link", { name: "Vineyard" }).click();
	await expect(page).toHaveURL(/\/en\/?$/);
	await expectDashboardLoaded(page);
});

test("sends the old Cantinanana addresses to the Cantina", async ({ page }) => {
	await page.goto("/en/cantinanana");
	await expectCantinaHome(page);

	await page.goto("/en/cantinanana/profile");
	await expect(page).toHaveURL(/\/en\/cantina\/profile$/);
});

test("shows the profile inside Cantina", async ({ page }) => {
	await page.goto("/en/cantina");
	await clickMobileNavLink(page, "Profile");

	await expect(page).toHaveURL(/\/en\/cantina\/profile$/);
	await expect(page.getByRole("main").getByText(e2eUser.email)).toBeVisible();
	await expectNoA11yViolations(page);

	await clickMobileNavLink(page, "Vats");
	await expectCantinaHome(page);
});

test("brings a signed-out visitor back to Cantina after sign-in", async ({
	browser,
}) => {
	const guestContext = await browser.newContext({
		...mobileUse,
		storageState: { cookies: [], origins: [] },
	});
	const guestPage = await guestContext.newPage();

	await guestPage.goto("/en/cantina");
	await expectSignInPage(guestPage);
	await signInWithCredentials(guestPage);

	await expectCantinaHome(guestPage);
	await guestContext.close();
});
