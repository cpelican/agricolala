import type { Fermentation } from "@prisma/client";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import { WineColorDot } from "./wine-color-dot";

const TAG =
	"inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-0.5 text-xs leading-[18px] font-medium text-neutral-700";

export function VatTags({
	vat,
	texts,
}: {
	vat: Pick<Fermentation, "color" | "mode">;
	texts: TranslationType["cantinanana"];
}) {
	return (
		<span className="flex flex-wrap gap-1.5">
			<span className={TAG}>
				<WineColorDot color={vat.color} />
				{texts.colors[vat.color]}
			</span>
			<span className={TAG}>{texts.modes[vat.mode]}</span>
		</span>
	);
}
