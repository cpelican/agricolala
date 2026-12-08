import type { ReactNode } from "react";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { formatNumber } from "@/lib/cantinanana/format";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locale";
import { LocalDay } from "./local-date";

const getLabel = <Value extends string>(
	labels: Record<Value, string>,
	value: Value | null,
) => value && labels[value];

/** The answers given when the vat was created; unanswered details are left out. */
export function VatSummary({
	vat,
	locale,
	texts,
}: {
	vat: FermentationDetail;
	locale: Locale;
	texts: TranslationType["cantinanana"];
}) {
	const { vat: labels } = texts;
	// A calendar day, saved at midnight UTC.
	const harvestDay = new Intl.DateTimeFormat(locale, {
		day: "numeric",
		month: "short",
		timeZone: "UTC",
	}).format(vat.harvestedAt);
	const entries: [string, ReactNode][] = [
		[labels.standard, texts.standards[vat.standard]],
		[labels.harvestedAt, harvestDay],
		[labels.startedAt, <LocalDay key="startedAt" date={vat.startedAt} />],
		[
			labels.volume,
			vat.volumeL !== null &&
				labels.volumeValue.replace(
					"{litres}",
					formatNumber(vat.volumeL, locale),
				),
		],
		[labels.grapeHealth, getLabel(texts.grapeHealth, vat.grapeHealth)],
		[labels.sorting, getLabel(texts.sorting, vat.sorting)],
		[
			labels.temperatureControl,
			getLabel(labels.temperatureControls, vat.temperatureControl),
		],
	];

	return (
		<section className="flex flex-col gap-3 px-4 pt-2">
			<h2 className="m-0 text-lg leading-6 font-semibold">
				{labels.atTheStart}
			</h2>
			<dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
				{entries
					.filter(([, value]) => value)
					.map(([label, value]) => (
						<div key={label}>
							<dt className="text-[13px] leading-[18px] text-neutral-600">
								{label}
							</dt>
							<dd className="m-0 text-sm leading-5 font-medium">{value}</dd>
						</div>
					))}
			</dl>
		</section>
	);
}
