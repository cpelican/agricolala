import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { Locale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";

export const ogImageSize = { width: 1200, height: 630 };
export const ogImageContentType = "image/png";
export const ogImageAlt = "Agricolala, your vineyard’s treatment notebook";

// The image can't use the fonts of lib/fonts.ts: it needs the files themselves, as woff.
// Keep the two in sync. Each path is written in full so the build ships the file.
async function loadFonts() {
	const [text, wordmark, title] = await Promise.all([
		readFile(
			join(
				process.cwd(),
				"node_modules/@fontsource/inter/files/inter-latin-400-normal.woff",
			),
		),
		readFile(
			join(
				process.cwd(),
				"node_modules/@fontsource/inter/files/inter-latin-700-normal.woff",
			),
		),
		readFile(
			join(
				process.cwd(),
				"node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-600-normal.woff",
			),
		),
	]);

	return [
		{ name: "Inter", data: text, weight: 400 as const },
		{ name: "Inter", data: wordmark, weight: 700 as const },
		{ name: "Schibsted Grotesk", data: title, weight: 600 as const },
	];
}

// Social preview (Slack, WhatsApp, X…) shared by every page: the welcome hero
// headline on the same graph paper as the page.
export async function renderOgImage(locale: Locale) {
	const { hero } = tServer(locale).welcome;

	return new ImageResponse(
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				padding: 80,
				backgroundColor: "#fdfdf9",
				backgroundImage:
					"linear-gradient(rgba(161,200,171,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(161,200,171,0.25) 1px, transparent 1px)",
				backgroundSize: "32px 32px",
				fontFamily: "Inter",
			}}
		>
			<div
				style={{
					display: "flex",
					fontSize: 40,
					fontWeight: 700,
					color: "#004b14",
				}}
			>
				Agricolala
			</div>
			<div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
				<div
					style={{
						display: "flex",
						fontSize: 76,
						lineHeight: 1.05,
						fontFamily: "Schibsted Grotesk",
						fontWeight: 600,
						letterSpacing: "-0.02em",
						color: "#004b14",
						maxWidth: 900,
					}}
				>
					{hero.title}
				</div>
				<div style={{ display: "flex", fontSize: 32, color: "#4d4d4d" }}>
					{hero.lead}
				</div>
			</div>
		</div>,
		{ ...ogImageSize, fonts: await loadFonts() },
	);
}
