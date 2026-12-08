import { ChevronRight } from "lucide-react";
import { LocaleLink } from "@/components/locale/locale-link";
import { EYEBROW } from "@/components/ui/typography";
import type { FermentationListItem } from "@/lib/cantinanana/data-fetcher";
import { formatAgo, formatDay, formatReading } from "@/lib/cantinanana/format";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locale";
import { VatType } from "./vat-type";

interface VatListProps {
	vats: FermentationListItem[];
	now: Date;
	locale: Locale;
	texts: TranslationType["cantinanana"];
}

function VatCard({
	vat,
	now,
	locale,
	texts,
}: Omit<VatListProps, "vats"> & { vat: FermentationListItem }) {
	const lastReading = vat.readings.at(0);

	return (
		<LocaleLink
			href={`/cantinanana/fermentations/${vat.id}`}
			className="flex items-center gap-3 rounded-lg border bg-card p-4 text-card-foreground no-underline shadow-xs hover:border-primary-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
		>
			<span className="flex min-w-0 flex-1 flex-col gap-2">
				<span className="text-lg leading-6 font-semibold break-words">
					{vat.name}
				</span>
				<VatType vat={vat} locale={locale} texts={texts} />
				<span className="flex flex-col gap-0.5 pt-1">
					<span className="text-[13px] leading-[18px] text-neutral-600">
						{formatDay(vat.startedAt, now, texts)}
						{lastReading &&
							` · ${texts.vats.lastRead.replace("{ago}", formatAgo(lastReading.measuredAt, now, locale))}`}
					</span>
					<span className="text-xl leading-7 font-semibold tabular-nums">
						{lastReading
							? formatReading(lastReading, vat.mustWeightUnit, locale, texts)
							: texts.vats.noReadings}
					</span>
				</span>
			</span>
			<ChevronRight
				aria-hidden="true"
				className="size-5 flex-none text-muted-foreground"
			/>
		</LocaleLink>
	);
}

/** The vats under their vintage, which comes sorted from the query. */
export function VatList({ vats, ...props }: VatListProps) {
	const vintages = [...new Set(vats.map((vat) => vat.vintage))];

	return (
		<div className="flex flex-col gap-6 px-4 pb-6">
			{vintages.map((vintage) => (
				<section key={vintage} className="flex flex-col gap-3">
					<h2 className={`m-0 ${EYEBROW}`}>
						{props.texts.vats.vintage.replace("{year}", String(vintage))}
					</h2>
					<ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
						{vats
							.filter((vat) => vat.vintage === vintage)
							.map((vat) => (
								<li key={vat.id}>
									<VatCard vat={vat} {...props} />
								</li>
							))}
					</ul>
				</section>
			))}
		</div>
	);
}
