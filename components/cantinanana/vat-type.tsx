import type { Fermentation } from "@prisma/client";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locale";
import { WineColorDot } from "./wine-color-dot";

/** The colour and how it ferments, in words: "Red, spontaneous". */
export function VatType({
	vat,
	locale,
	texts,
}: {
	vat: Pick<Fermentation, "color" | "mode">;
	locale: Locale;
	texts: TranslationType["cantinanana"];
}) {
	return (
		<span className="flex items-center gap-2 text-sm leading-5 text-neutral-700">
			<WineColorDot color={vat.color} />
			{texts.colors[vat.color]},{" "}
			{texts.modes[vat.mode].toLocaleLowerCase(locale)}
		</span>
	);
}
