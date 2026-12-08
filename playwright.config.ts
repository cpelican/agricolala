import { defineConfig, devices } from "@playwright/test";
import { authStatePath } from "./e2e/support/e2e-data";
import { applyE2eDatabaseEnv, getE2eDatabaseUrl } from "./e2e/support/e2e-env";
import { mobileUse } from "./e2e/support/playwright-mobile";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3002";
const serverUrl = new URL(baseURL);
const port = serverUrl.port || "3002";

// Never inherit dev .env DATABASE_URL (e.g. port 5435) during Playwright runs.
applyE2eDatabaseEnv();
const e2eDatabaseUrl = getE2eDatabaseUrl();
process.env.NEXTAUTH_SECRET ??= "playwright-local-secret";
process.env.NEXTAUTH_URL ??= baseURL;
process.env.TEST_USER_EMAIL ??= "playwright@agricolala.test";
process.env.TEST_USER_PASSWORD ??= "playwright-local-password";

const recordDemo = process.env.PLAYWRIGHT_RECORD_DEMO === "1";

export default defineConfig({
	testDir: "./e2e",
	globalSetup: "./e2e/global-setup.ts",
	globalTeardown: "./e2e/global-teardown.ts",
	fullyParallel: false,
	workers: 1,
	timeout: 45_000,
	expect: {
		timeout: 10_000,
	},
	use: {
		...mobileUse,
		baseURL,
		storageState: authStatePath,
		trace: "retain-on-failure",
		screenshot: "only-on-failure",
		video: recordDemo ? "on" : "retain-on-failure",
	},
	webServer: {
		command: `npm run dev -- --hostname ${serverUrl.hostname} --port ${port}`,
		url: `${baseURL}/api/health`,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		env: {
			...process.env,
			DATABASE_URL: e2eDatabaseUrl,
			DIRECT_URL: e2eDatabaseUrl,
			PLAYWRIGHT: "1",
			NEXT_PUBLIC_PLAYWRIGHT: "1",
			CANTINANANA_BETA_EMAILS: process.env.TEST_USER_EMAIL,
			// Never send real emails from e2e, even if dev `.env` has Resend keys.
			RESEND_API_KEY: "",
			ACCESS_REQUEST_NOTIFY_EMAIL: "",
			EMAIL_FROM: "",
		},
	},
	projects: [
		{
			name: "setup",
			testMatch: /auth\.setup\.ts/,
		},
		{
			name: "mobile-chromium",
			testMatch: /.*\.spec\.ts$/,
			use: { ...devices["Pixel 5"] },
			dependencies: ["setup"],
		},
		{
			// Recordings for pull requests, see .agents/skills/ux-demo. Not tests.
			name: "demo",
			testMatch: /.*\.demo\.ts$/,
			timeout: 180_000,
			// Slow enough to follow each tap, also in helpers shared with the specs.
			use: { ...devices["Pixel 5"], launchOptions: { slowMo: 700 } },
			dependencies: ["setup"],
		},
	],
});
