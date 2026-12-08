import { seedE2eData } from "./support/e2e-data";
import {
	expectNotFoundPage,
	expectSignInPage,
	missingParcelPath,
} from "./support/error-pages";
import { pendingUserContext } from "./support/pending-user-session";
import { mobileUse } from "./support/playwright-mobile";
import { test } from "./support/test";

test("redirects unauthenticated users to sign-in", async ({ browser }) => {
	const guestContext = await browser.newContext({
		...mobileUse,
		storageState: { cookies: [], origins: [] },
	});
	const guestPage = await guestContext.newPage();

	await guestPage.goto("/en/parcels");
	await expectSignInPage(guestPage);
	await guestContext.close();
});

test("lets a session whose user no longer exists sign in again", async ({
	browser,
	baseURL,
}) => {
	// Wipes the database: the waiting account's session has no user behind it.
	await seedE2eData();
	const context = await pendingUserContext(browser, baseURL ?? "");
	const page = await context.newPage();

	await page.goto("/en/parcels");
	await expectSignInPage(page);
	await context.close();
});

test("shows not-found page for an unknown parcel", async ({ page }) => {
	await page.goto(missingParcelPath());
	await expectNotFoundPage(page);
});
