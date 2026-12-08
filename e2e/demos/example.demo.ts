import { addTreatmentFromDialog } from "../support/add-treatment";
import { desktopUse, expect, test } from "../support/demo";

test("phone", async ({ demo, page }) => {
	await page.goto("/en/treatments");
	const completed = page.getByRole("heading", { name: /Completed/ });
	await expect(completed).toBeVisible();

	await demo.gif("add-treatment", async () => {
		await demo.hold();
		await addTreatmentFromDialog(page);
		await expect(completed).toHaveText(/5/);
		await demo.hold();
	});
	await demo.screenshot("treatments-phone");
});

test.describe("desktop", () => {
	test.use(desktopUse);

	test("desktop", async ({ demo, page }) => {
		await page.goto("/en/treatments");
		await expect(
			page.getByRole("heading", { name: /Completed/ }),
		).toBeVisible();
		await demo.screenshot("treatments-desktop");
	});
});
