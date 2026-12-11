import { expect, test } from "./support/test";
import { expectNoA11yViolations } from "./support/accessibility";
import {
	getChartSummary,
	getCopperDataset,
	getDashboardChart,
} from "./support/chart";
import { expectedCopperChartKg } from "./support/e2e-data";
import { expectDashboardLoaded } from "./support/assertions";

test.describe.configure({ mode: "serial" });

test("dashboard shows April treatment data in the line chart", async ({
	page,
}) => {
	await page.goto("/en");
	await expectDashboardLoaded(page);
	await expectNoA11yViolations(page);

	const main = page.getByRole("main");
	const chart = getDashboardChart(main);
	const summary = await getChartSummary(chart);
	expect(summary.labels).toEqual([
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec",
	]);

	const copperDataset = getCopperDataset(summary);
	expect(copperDataset?.data).toEqual(expectedCopperChartKg());
	await expect(
		main.getByText("Product applied", { exact: true }),
	).toBeVisible();
	await expect(main.getByText("256 g", { exact: true })).toBeVisible();
	await expect(
		main.getByText("Active substance", { exact: true }),
	).toBeVisible();
	await expect(main.getByText("1.6 kg/ha", { exact: true })).toBeVisible();
});
