import { ChevronRight } from "lucide-react";
import { LocaleLink } from "@/components/locale/locale-link";
import { ExperimentalLabel } from "@/components/ui/experimental-label";
import { EYEBROW } from "@/components/ui/typography";
import type { FermentationListItem } from "@/lib/cantinanana/data-fetcher";
import {
	compareUrgency,
	type FermentationStatus,
	getStatuses,
	needsChecking,
} from "@/lib/cantinanana/fermentation-curve";
import { formatAgo, formatDay, formatReading } from "@/lib/cantinanana/format";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locale";
import { Sparkline } from "./sparkline";
import { StatusChip } from "./status-chip";
import { VatType } from "./vat-type";

interface VatListProps {
	vats: FermentationListItem[];
	now: Date;
	locale: Locale;
	texts: TranslationType["cantinanana"];
}

type CheckedVats = {
	vat: FermentationListItem;
	statuses: FermentationStatus[];
}[];

function VatCard({
	vat,
	statuses,
	now,
	locale,
	texts,
}: Omit<VatListProps, "vats"> & CheckedVats[number]) {
	const lastReading = vat.readings.at(0);

	return (
		<LocaleLink
			href={`/cantinanana/fermentations/${vat.id}`}
			className="flex items-center gap-3 rounded-lg border bg-card p-4 text-card-foreground no-underline shadow-xs hover:border-primary-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
		>
			<span className="flex min-w-0 flex-1 flex-col gap-2">
				<span className="flex items-center justify-between gap-3">
					<span className="flex min-w-0 flex-col gap-2">
						<span className="text-lg leading-6 font-semibold break-words">
							{vat.name}
						</span>
						<VatType vat={vat} locale={locale} texts={texts} />
					</span>
					<Sparkline vat={vat} />
				</span>
				<span className="flex flex-wrap gap-1.5">
					{statuses.map((status) => (
						<StatusChip key={status} status={status} texts={texts} />
					))}
				</span>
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

function VatGroup({
	title,
	vats,
	...props
}: Omit<VatListProps, "vats"> & { title: string; vats: CheckedVats }) {
	return (
		vats.length > 0 && (
			<section aria-label={title} className="flex flex-col gap-3">
				<h3 className="m-0 text-lg leading-6 font-semibold">
					{title} ({vats.length})
				</h3>
				<ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
					{vats.map((checked) => (
						<li key={checked.vat.id}>
							<VatCard {...checked} {...props} />
						</li>
					))}
				</ul>
			</section>
		)
	);
}

/** The vats under their vintage, which comes sorted from the query: first those to check. */
export function VatList({ vats, ...props }: VatListProps) {
	const { vats: labels, curve } = props.texts;
	const vintages = [...new Set(vats.map((vat) => vat.vintage))];
	const checked = vats.map((vat) => ({ vat, statuses: getStatuses(vat) }));

	return (
		<div className="flex flex-col gap-6 px-4 pb-6">
			{vintages.map((vintage) => {
				const ofVintage = checked.filter(({ vat }) => vat.vintage === vintage);
				return (
					<section key={vintage} className="flex flex-col gap-4">
						<h2 className={`m-0 ${EYEBROW}`}>
							{labels.vintage.replace("{year}", String(vintage))}
						</h2>
						<VatGroup
							title={labels.toCheck}
							vats={ofVintage
								.filter(({ statuses }) => needsChecking(statuses))
								.sort((a, b) => compareUrgency(a.statuses, b.statuses))}
							{...props}
						/>
						<VatGroup
							title={labels.normal}
							vats={ofVintage.filter(
								({ statuses }) => !needsChecking(statuses),
							)}
							{...props}
						/>
					</section>
				);
			})}
			<p className="m-0 flex flex-col items-start gap-1.5 text-xs text-muted-foreground italic">
				<ExperimentalLabel />
				{curve.disclaimer}
			</p>
		</div>
	);
}
