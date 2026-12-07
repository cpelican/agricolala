// Shared typography of the welcome page sections. Text and buttons come from
// components/ui/typography.ts so the logged-in app uses the same ones.
import { Schibsted_Grotesk } from "next/font/google";

export {
	PRIMARY_BUTTON,
	PRIMARY_BUTTON_ARROW,
	SECTION_TEXT,
} from "@/components/ui/typography";

// Headings of the welcome page only: a plain sans-serif, calmer than bold Inter.
const displayFont = Schibsted_Grotesk({
	weight: "600",
	subsets: ["latin"],
	display: "swap",
});

export const DISPLAY_TITLE = `${displayFont.className} mb-0 leading-[1.08] tracking-[-0.02em] text-balance text-primary-700`;
export const SECTION_TITLE = `${DISPLAY_TITLE} mt-0 text-[28px] min-[900px]:text-[clamp(30px,3.4vw,42px)]`;
export const SECTION =
	"mx-auto max-w-[1200px] px-4 pt-[72px] min-[900px]:px-6 min-[900px]:pt-[120px]";
