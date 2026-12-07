import { expect, type Browser, type Page } from "@playwright/test";
import {
	authStatePath,
	e2eUser,
	ensureAuthStateDirectory,
	seedE2eData,
} from "./e2e-data";
import { mobileUse } from "./playwright-mobile";

/** Fills in and submits the sign-in page that `page` is on. */
export async function signInWithCredentials(page: Page) {
	await page.getByPlaceholder("Email").fill(e2eUser.email);
	await page.getByPlaceholder("Password").fill(e2eUser.password);
	await page.getByRole("button", { name: "Sign in with credentials" }).click();
}

/** Seeds e2e DB and writes fresh `e2e/.auth/user.json` (always re-login after reset). */
export async function ensureE2eAuthState(browser: Browser) {
	await seedE2eData();
	await ensureAuthStateDirectory();

	const context = await browser.newContext({
		...mobileUse,
		storageState: { cookies: [], origins: [] },
	});
	const page = await context.newPage();
	await page.goto("/auth/signin");
	await signInWithCredentials(page);
	await page.waitForURL(/\/en(?:$|[/?#])/);
	await expect(page.getByRole("heading", { name: /Welcome/i })).toBeVisible();
	await context.storageState({ path: authStatePath });
	await context.close();
}
