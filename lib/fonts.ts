import { Inter, Schibsted_Grotesk } from "next/font/google";

// Text, buttons, figures and the wordmark: `font-sans` in Tailwind.
export const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
	display: "swap",
});

// Titles only, always semibold: `font-title` in Tailwind (see app/globals.css).
const schibstedGrotesk = Schibsted_Grotesk({
	weight: "600",
	subsets: ["latin"],
	variable: "--font-schibsted-grotesk",
	display: "swap",
});

/** Put on <html>: defines the CSS variables behind `font-sans` and `font-title`. */
export const fontVariables = `${inter.variable} ${schibstedGrotesk.variable}`;
