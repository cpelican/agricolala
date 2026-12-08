"use client";

import { ChevronRight } from "lucide-react";
import { LocaleLink } from "@/components/locale/locale-link";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationListItem } from "@/lib/cantinanana/data-fetcher";
import {
	type FermentationStatus,
	isWaitingToStart,
} from "@/lib/cantinanana/fermentation-curve";
import {
	formatAgo,
	formatReading,
	formatTimeInVat,
} from "@/lib/cantinanana/format";
import { Sparkline } from "./sparkline";
import { StartControl } from "./start-control";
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
 * The link on the vat's name covers the whole card. The start button lies above it, not
 * inside it, with some room around so that a tap just beside it does not open the vat.
 */
export function VatCard({ vat, statuses, now, starts }: VatCardProps) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;

	return (
		<article className="relative isolate rounded-lg border bg-card text-card-foreground shadow-xs hover:border-primary-200">
			<div className="flex items-center gap-3 p-4">
				<div className="flex min-w-0 flex-1 flex-col gap-2">
					<div className="flex items-center justify-between gap-3">
						<div className="flex min-w-0 flex-col gap-2">
							<LocaleLink
								href={`/cantinanana/fermentations/${vat.id}`}
								className="text-lg leading-6 font-semibold break-words text-card-foreground no-underline after:absolute after:inset-0 after:rounded-lg focus-visible:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-ring"
							>
								{vat.name}
							</LocaleLink>
							<VatType vat={vat} locale={locale} texts={texts} />
						</div>
						<Sparkline vat={vat} />
					</div>
					<div className="flex flex-wrap gap-1.5">
						{statuses.map((status) => (
							<StatusChip key={status} status={status} texts={texts} />
						))}
					</div>
					<LastReading vat={vat} statuses={statuses} now={now} />
				</div>
				<ChevronRight
					aria-hidden="true"
					className="size-5 flex-none text-muted-foreground"
				/>
			</div>
			{(isWaitingToStart(statuses) || starts.getChange(vat.id)) && (
				<div className="relative z-1 px-4 pt-1 pb-4">
					<StartControl vat={vat} starts={starts} />
				</div>
			)}
		</article>
	);
}

function LastReading({
	vat,
	statuses,
	now,
}: Pick<VatCardProps, "vat" | "statuses" | "now">) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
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
