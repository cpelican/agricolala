"use client";

import { ExperimentalLabel } from "@/components/ui/experimental-label";
import { EYEBROW } from "@/components/ui/typography";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationListItem } from "@/lib/cantinanana/data-fetcher";
import {
	compareUrgency,
	type FermentationStatus,
	getStatuses,
	needsChecking,
} from "@/lib/cantinanana/fermentation-curve";
import { type Starts, useStarts } from "./use-starts";
import { VatCard } from "./vat-card";

type CheckedVat = {
	vat: FermentationListItem;
	statuses: FermentationStatus[];
	/** What places the vat in the list. */
	sortedBy: FermentationStatus[];
};

/** While "Undo" shows, the vat keeps the place it had before the tap. */
function checkVat(
	vat: FermentationListItem,
	now: Date,
	starts: Starts,
): CheckedVat {
	const statuses = getStatuses(starts.withChange(vat), now);
	const sortedBy = starts.getChange(vat.id)
		? getStatuses({ ...vat, startObservedAt: null }, now)
		: statuses;
	return { vat, statuses, sortedBy };
}

function VatGroup({
	title,
	vats,
	now,
	starts,
}: {
	title: string;
	vats: CheckedVat[];
	now: Date;
	starts: Starts;
}) {
	return (
		vats.length > 0 && (
			<section aria-label={title} className="flex flex-col gap-3">
				<h3 className="m-0 text-lg leading-6 font-semibold">
					{title} ({vats.length})
				</h3>
				<ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">
					{vats.map(({ vat, statuses }) => (
						<li key={vat.id}>
							<VatCard
								vat={vat}
								statuses={statuses}
								now={now}
								starts={starts}
							/>
						</li>
					))}
				</ul>
			</section>
		)
	);
}

/** The vats under their vintage, which comes sorted from the query: first those to check. */
export function VatList({
	vats,
	now,
}: {
	vats: FermentationListItem[];
	now: Date;
}) {
	const { vats: labels, curve } = useTranslations().translations.cantinanana;
	const starts = useStarts();
	const vintages = [...new Set(vats.map((vat) => vat.vintage))];
	const checked = vats.map((vat) => checkVat(vat, now, starts));

	return (
		<div className="flex flex-col gap-6 px-4 pb-24">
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
								.filter(({ sortedBy }) => needsChecking(sortedBy))
								.sort((a, b) => compareUrgency(a.sortedBy, b.sortedBy))}
							now={now}
							starts={starts}
						/>
						<VatGroup
							title={labels.normal}
							vats={ofVintage.filter(
								({ sortedBy }) => !needsChecking(sortedBy),
							)}
							now={now}
							starts={starts}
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
