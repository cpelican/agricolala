"use client";

import { useTranslations } from "@/contexts/translations-context";
import type { FermentationDetail } from "@/lib/cantina/data-fetcher";
import { getStatuses, hasLowActivity } from "@/lib/cantina/fermentation-curve";
import { FOCUS_AREA } from "@/lib/focus-area";
import { StartBadge } from "./start-badge";
import { StartDate } from "./start-date";
import { StatusChip } from "./status-chip";
import { useStarts } from "./use-starts";

const TEXT = "m-0 text-sm leading-5 text-neutral-700";

/** Each status with what it means, the most urgent first, after the one that has the start button. */
export function VatStatus({
	vat: savedVat,
	now,
}: {
	vat: FermentationDetail;
	now: Date;
}) {
	const texts = useTranslations().translations.cantina;
	const starts = useStarts();
	const vat = starts.withChange(savedVat);
	const statuses = getStatuses(vat, now);
	const { startStatus, otherStatuses } = starts.splitStatuses(vat.id, statuses);

	return (
		// The start button and "Edit the start" take each other's place.
		<div {...FOCUS_AREA} className="flex flex-col gap-2">
			<ul
				aria-label={texts.vat.status}
				className="m-0 flex list-none flex-col gap-2 p-0"
			>
				{startStatus && (
					<li className="flex flex-col items-start gap-1.5">
						<StartBadge vat={vat} status={startStatus} starts={starts} />
						<p className={TEXT}>{texts.statuses[startStatus].description}</p>
					</li>
				)}
				{otherStatuses.map((status) => (
					<li key={status} className="flex flex-col items-start gap-1">
						<StatusChip status={status} texts={texts} />
						<p className={TEXT}>{texts.statuses[status].description}</p>
					</li>
				))}
			</ul>
			{hasLowActivity(vat, now) && (
				<p className={TEXT}>{texts.curve.lowActivity}</p>
			)}
			{!startStatus && <StartDate vat={vat} />}
		</div>
	);
}
