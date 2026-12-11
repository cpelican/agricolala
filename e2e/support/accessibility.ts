import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";

// What a page or dialog must pass: the WCAG 2.2 A and AA rules axe can check in a browser.
const WCAG_TAGS = [
	"wcag2a",
	"wcag2aa",
	"wcag21a",
	"wcag21aa",
	"wcag22aa",
] as const;
// Minor and moderate findings are worth a look but do not block a change.
const BLOCKING_IMPACTS = new Set(["serious", "critical"]);
// The toasts' region is Radix's markup, which axe misreads while a toast shows: its focus
// proxies are aria-hidden on purpose (they pass focus on to the toasts), and each toast is
// an <li> with role="status", so the <ol> seems to hold something that is not an item.
const SKIPPED = "[data-a11y-skip]";

async function markToastRegion(page: Page) {
	await page.evaluate(() =>
		document
			.querySelector("[data-toast-viewport]")
			?.parentElement?.setAttribute("data-a11y-skip", ""),
	);
}

/**
 * No serious or critical accessibility violation on the page, or in `within` (a dialog,
 * which a page scan would miss while it is closed). Call it once the content is loaded.
 */
export async function expectNoA11yViolations(page: Page, within?: Locator) {
	await markToastRegion(page);
	let builder = new AxeBuilder({ page })
		.withTags([...WCAG_TAGS])
		.exclude(SKIPPED);
	if (within) {
		const id = await within.evaluate((element) => {
			element.setAttribute("data-a11y-scan", "");
			return "[data-a11y-scan]";
		});
		builder = builder.include(id);
	}
	const { violations } = await builder.analyze();
	if (within) {
		await within.evaluate((element) =>
			element.removeAttribute("data-a11y-scan"),
		);
	}
	const blocking = violations
		.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""))
		.map(
			(violation) =>
				`${violation.impact} ${violation.id}: ${violation.help}\n${violation.nodes
					.map((node) => `  ${node.target.join(" ")}`)
					.join("\n")}`,
		);
	expect(blocking, blocking.join("\n\n")).toEqual([]);
}
