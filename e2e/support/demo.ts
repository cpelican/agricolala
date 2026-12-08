import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { PNG } from "pngjs";
import { expect, test as base } from "./test";

const mediaDir = join(process.cwd(), "test-results", "ux-demo");
const FRAME_INTERVAL_MS = 140;
/** How long the last frame stays before the GIF loops. */
const LAST_FRAME_MS = 2_000;

/** For `test.use(desktopUse)`: demos are on a phone by default. */
export const desktopUse = {
	viewport: { width: 1280, height: 860 },
	deviceScaleFactor: 1,
	isMobile: false,
	hasTouch: false,
};

interface Frame {
	at: number;
	png: Buffer;
}

/** Shows a dot where the page is tapped, as a GIF has no cursor. */
function showTaps() {
	addEventListener(
		"pointerdown",
		({ clientX, clientY }) => {
			const dot = document.createElement("div");
			dot.style.cssText = `position:fixed;left:${clientX - 18}px;top:${clientY - 18}px;width:36px;height:36px;border-radius:50%;background:rgb(245 158 11 / .55);z-index:2147483647;pointer-events:none`;
			document.documentElement.append(dot);
			setTimeout(() => dot.remove(), 450);
		},
		true,
	);
}

async function captureFrames(page: Page, act: () => Promise<void>) {
	const frames: Frame[] = [];
	let isRecording = true;
	const capture = async () => {
		while (isRecording) {
			const at = Date.now();
			const png = await page.screenshot({ scale: "css" });
			// A still page is one long frame, which keeps the file small.
			if (!frames.at(-1)?.png.equals(png)) {
				frames.push({ at, png });
			}
			await page.waitForTimeout(
				Math.max(0, FRAME_INTERVAL_MS - (Date.now() - at)),
			);
		}
	};
	const stopAfterAct = async () => {
		try {
			await act();
		} finally {
			isRecording = false;
		}
	};
	await Promise.all([stopAfterAct(), capture()]);
	return { frames, endedAt: Date.now() };
}

function encodeGif(frames: Frame[], endedAt: number) {
	const gif = GIFEncoder();
	frames.forEach(({ at, png }, index) => {
		const { data, width, height } = PNG.sync.read(png);
		const palette = quantize(data, 256);
		const until = frames[index + 1]?.at ?? endedAt + LAST_FRAME_MS;
		gif.writeFrame(applyPalette(data, palette), width, height, {
			palette,
			delay: until - at,
		});
	});
	gif.finish();
	return gif.bytes();
}

/** For whoever checks the GIF: image viewers often show only its first frame. */
function saveFrames(name: string, frames: Frame[]) {
	const framesDir = join(mediaDir, "frames", name);
	mkdirSync(framesDir, { recursive: true });
	frames.forEach(({ png }, index) => {
		writeFileSync(
			join(framesDir, `${String(index).padStart(3, "0")}.png`),
			png,
		);
	});
}

function createDemo(page: Page) {
	return {
		/** Records what `act` does. Open the page first, so that loading stays out. */
		async gif(name: string, act: () => Promise<void>) {
			const { frames, endedAt } = await captureFrames(page, act);
			saveFrames(name, frames);
			const bytes = encodeGif(frames, endedAt);
			writeFileSync(join(mediaDir, `${name}.gif`), bytes);
			console.log(
				`${name}.gif: ${frames.length} frames, ${(bytes.length / 1e6).toFixed(1)} MB`,
			);
		},
		async screenshot(name: string, { fullPage = false } = {}) {
			await page.screenshot({
				path: join(mediaDir, `${name}.png`),
				animations: "disabled",
				fullPage,
			});
		},
		/** Leaves the viewer time to read. */
		async hold(ms = 1_200) {
			await page.waitForTimeout(ms);
		},
	};
}

export const test = base.extend<{ demo: ReturnType<typeof createDemo> }>({
	demo: async ({ page }, provide) => {
		mkdirSync(mediaDir, { recursive: true });
		await page.addInitScript(showTaps);
		await provide(createDemo(page));
	},
});
export { expect };
