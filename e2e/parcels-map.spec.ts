import { expect, type Page } from "@playwright/test";
import { expectNoA11yViolations } from "./support/accessibility";
import {
	seedE2eDataNoParcels,
	seedE2eDataOneParcel,
	seededParcel,
} from "./support/e2e-data";
import {
	addParcelOnMap,
	dismissLocationFailureBanner,
	expectLocationFailureBanner,
	expectNoLocationFailureBanner,
	expectParcelInList,
	goToIdleHome,
	goToParcelsPage,
} from "./support/parcels-map";
import { drawParcelButtonLabel, parcelLocationMapLabel } from "./support/map";
import { test } from "./support/test";

const getMap = (page: Page) =>
	page.getByRole("application", { name: parcelLocationMapLabel });

/** Moves the map with an arrow key, then adds a corner at its centre with Enter. */
async function panAndAddCorner(page: Page, key: string, corners: number) {
	const pane = getMap(page).locator(".leaflet-map-pane");
	const before = (await pane.getAttribute("style")) ?? "";
	await page.keyboard.press(key);
	await page.keyboard.press(key);
	await expect(pane).not.toHaveAttribute("style", before);
	await page.keyboard.press("Enter");
	await expect(page.getByText(`Corners: ${corners}`)).toBeAttached();
}

test.afterEach(async ({ page }) => {
	await goToIdleHome(page);
});

test("creates first parcel with geolocation enabled and no existing parcels", async ({
	page,
}) => {
	await seedE2eDataNoParcels();
	await goToParcelsPage(page);
	await expectNoLocationFailureBanner(page);

	const parcelName = "E2E Map Geo Enabled";
	await addParcelOnMap(page, parcelName);
	await expectParcelInList(page, parcelName);
});

test.describe("geolocation disabled", () => {
	test.use({
		geolocation: undefined,
		permissions: [],
	});

	test("creates first parcel with geolocation disabled and no existing parcels", async ({
		page,
	}) => {
		await seedE2eDataNoParcels();
		await goToParcelsPage(page);
		await expectLocationFailureBanner(page);
		await dismissLocationFailureBanner(page);

		const parcelName = "E2E Map Geo Disabled";
		await addParcelOnMap(page, parcelName);
		await expectParcelInList(page, parcelName);
	});

	test("draws a parcel with the keyboard", async ({ page }) => {
		await seedE2eDataOneParcel();
		await goToParcelsPage(page);
		await expectNoA11yViolations(page);

		const addParcel = page.getByRole("button", { name: drawParcelButtonLabel });
		await addParcel.press("Enter");
		await expect(getMap(page)).toBeFocused();
		await expect(
			page.getByText(
				"Move the map with the arrow keys, then press Enter to add a corner at its centre.",
			),
		).toBeVisible();

		await page.keyboard.press("Enter");
		await expect(page.getByText("Corners: 1")).toBeAttached();
		await panAndAddCorner(page, "ArrowRight", 2);
		await panAndAddCorner(page, "ArrowDown", 3);
		// A key with a modifier is the browser's, not a corner.
		await page.keyboard.press("Control+Enter");
		await expect(page.getByText("Corners: 3")).toBeAttached();

		await page.getByRole("button", { name: "Finish" }).press("Enter");
		const dialog = page.getByRole("dialog", { name: "New parcel" });
		await expect(dialog).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(dialog).toBeHidden();
		await expect(addParcel).toBeFocused();
	});

	test("creates a second parcel when one already exists", async ({ page }) => {
		await seedE2eDataOneParcel();
		await goToParcelsPage(page);
		await expectNoLocationFailureBanner(page);
		await expectParcelInList(page, seededParcel.name);

		const secondParcelName = "E2E Map Second Parcel";
		await addParcelOnMap(page, secondParcelName);
		await expectParcelInList(page, seededParcel.name);
		await expectParcelInList(page, secondParcelName);
	});
});
