import {
	type CheckedVat,
	getStatuses,
	hasLowActivity,
} from "@/lib/cantinanana/fermentation-curve";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import { StatusChip } from "./status-chip";

const TEXT = "m-0 text-sm leading-5 text-neutral-700";

/** Each status with what it means, the most urgent first. */
export function VatStatus({
	vat,
	texts,
}: {
	vat: CheckedVat;
	texts: TranslationType["cantinanana"];
}) {
	return (
		<div className="flex flex-col gap-2">
			<ul
				aria-label={texts.vat.status}
				className="m-0 flex list-none flex-col gap-2 p-0"
			>
				{getStatuses(vat).map((status) => (
					<li key={status} className="flex flex-col items-start gap-1">
						<StatusChip status={status} texts={texts} />
						<p className={TEXT}>{texts.statuses[status].description}</p>
					</li>
				))}
			</ul>
			{hasLowActivity(vat) && <p className={TEXT}>{texts.curve.lowActivity}</p>}
		</div>
	);
}
