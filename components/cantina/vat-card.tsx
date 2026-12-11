"use client";

import { ChevronRight } from "lucide-react";
import { LocaleLink } from "@/components/locale/locale-link";
import { FOCUS_AREA } from "@/lib/focus-area";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationListItem } from "@/lib/cantina/data-fetcher";
import {
	type FermentationStatus,
	isWaitingToStart,
} from "@/lib/cantina/fermentation-curve";
import {
	formatAgo,
	formatReading,
	formatTimeInVat,
} from "@/lib/cantina/format";
import { Sparkline } from "./sparkline";
import { StartBadge } from "./start-badge";
import { StatusChip } from "./status-chip";
import type { Starts } from "./use-starts";
import { VatType } from "./vat-type";

interface VatCardProps {
	vat: FermentationListItem;
	statuses: FermentationStatus[];
	now: Date;
	starts: Starts;
}

/**
 * The link on the vat's name covers the whole card. The badge with the start button lies
 * above it, not inside it. Its whole row keeps taps from the link: the badge gets shorter
 * when tapped, and the second tap of a double tap can land beside it.
 */
export function VatCard({ vat, statuses, now, starts }: VatCardProps) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantina;
	const { startStatus, otherStatuses } = starts.splitStatuses(vat.id, statuses);

	return (
		// When "Undo" goes, focus goes back to the vat's link.
		<article
			{...FOCUS_AREA}
			className="relative isolate rounded-lg border bg-card text-card-foreground shadow-xs hover:border-primary-200"
		>
			<div className="flex flex-col gap-2 p-4">
				<div className="flex items-center gap-3">
					<div className="flex min-w-0 flex-1 flex-col gap-2">
						<LocaleLink
							href={`/cantina/fermentations/${vat.id}`}
							className="text-lg leading-6 font-semibold break-words text-card-foreground no-underline after:absolute after:inset-0 after:rounded-lg focus-visible:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-ring"
						>
							{vat.name}
						</LocaleLink>
						<VatType vat={vat} locale={locale} texts={texts} />
					</div>
					<Sparkline vat={vat} />
					<ChevronRight
						aria-hidden="true"
						className="size-5 flex-none text-muted-foreground"
					/>
				</div>
				{startStatus && (
					<div className="relative z-1 py-1 select-none">
						<StartBadge vat={vat} status={startStatus} starts={starts} />
					</div>
				)}
				{otherStatuses.length > 0 && (
					<div className="flex flex-wrap gap-1.5">
						{otherStatuses.map((status) => (
							<StatusChip key={status} status={status} texts={texts} />
						))}
					</div>
				)}
				<LastReading vat={vat} statuses={statuses} now={now} />
			</div>
		</article>
	);
}

function LastReading({
	vat,
	statuses,
	now,
}: Pick<VatCardProps, "vat" | "statuses" | "now">) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantina;
	const lastReading = vat.readings.at(0);

	return (
		<div className="flex flex-col gap-0.5 pt-1">
			<span className="text-[13px] leading-[18px] text-neutral-600">
				{formatTimeInVat(
					vat.filledAt,
					isWaitingToStart(statuses),
					now,
					locale,
					texts,
				)}
				{lastReading &&
					` · ${texts.vats.lastRead.replace("{ago}", formatAgo(lastReading.measuredAt, now, locale))}`}
			</span>
			<span className="text-xl leading-7 font-semibold tabular-nums">
				{lastReading
					? formatReading(lastReading, vat.mustWeightUnit, locale, texts)
					: texts.vats.noReadings}
			</span>
		</div>
	);
}
