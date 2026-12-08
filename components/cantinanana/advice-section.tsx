"use client";

import { FermentationStandard } from "@prisma/client";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExperimentalLabel } from "@/components/ui/experimental-label";
import { useTranslations } from "@/contexts/translations-context";
import { ADVICE_SOURCES } from "@/lib/cantinanana/advice-sources";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import {
	type AdvisedAddition,
	ASKS_FOR_READING,
	RECORDED_FROM,
} from "@/lib/cantinanana/advice-levels";
import {
	type Advice,
	type VatAdvice,
} from "@/lib/cantinanana/fermentation-advice";
import { getSugarTest } from "@/lib/cantinanana/sugar-test";
import { TEMPERATURE_RANGE } from "@/lib/cantinanana/fermentation-reference";
import { fillText, formatNumber } from "@/lib/cantinanana/format";
import { AdditionDialog } from "./addition-dialog";
import { AdviceDetails, OrganicSo2Limit } from "./advice-details";
import { ADVICE_TEXT, AdviceLevel, AdviceSources } from "./advice-notes";
import { getRecordLabel } from "./advised-addition";
import { HideOrganicOptions, OrganicOptionsOffer } from "./organic-options";
import { ReadingDialog } from "./reading-dialog";

interface AdviceListProps {
	vat: FermentationDetail;
	statuses: VatAdvice["statuses"];
	advice: Advice[];
	/** Opens the dialog of a new reading, or of the addition advised. */
	onRecord: (opened: AdvisedAddition | "READING") => void;
}

/**
 * What to consider now. Only the first advice is open; the others show their title, so that
 * none is hidden. Organic ones come last, under their own title.
 */
export function AdviceSection({
	vat,
	advice: { advice, canOptIn, statuses },
}: {
	vat: FermentationDetail;
	advice: VatAdvice;
}) {
	const texts = useTranslations().translations.cantinanana.advice;
	const [opened, setOpened] = useState<AdvisedAddition | "READING" | null>(
		null,
	);
	const close = () => setOpened(null);
	const list = { vat, statuses, onRecord: setOpened };
	const organic = advice.filter(
		({ level }) => level === FermentationStandard.ORGANIC,
	);

	return (
		<>
			{(advice.length > 0 || canOptIn) && (
				<Card className="flex flex-col gap-3 p-4">
					<div className="flex flex-wrap items-center gap-2">
						<h2 className="m-0 text-lg leading-6 font-semibold">
							{texts.title}
						</h2>
						<ExperimentalLabel />
					</div>
					<AdviceList
						{...list}
						advice={advice.filter((item) => !organic.includes(item))}
					/>
					{organic.length > 0 && <OrganicOptions {...list} advice={organic} />}
					{canOptIn && <OrganicOptionsOffer vatId={vat.id} />}
					<p className="m-0 text-xs text-muted-foreground italic">
						{texts.disclaimer}
					</p>
				</Card>
			)}
			{opened === "READING" && (
				<ReadingDialog
					vat={{ ...vat, hasReadings: vat.readings.length > 0 }}
					onClose={close}
				/>
			)}
			{opened && opened !== "READING" && (
				<AdditionDialog vat={vat} advised={opened} onClose={close} />
			)}
		</>
	);
}

function OrganicOptions(props: AdviceListProps) {
	const { options } = useTranslations().translations.cantinanana.advice;
	const { vat } = props;
	const isBiodynamic = vat.standard === FermentationStandard.BIODYNAMIC;
	const title = isBiodynamic ? options.title : options.organicTitle;

	return (
		<section aria-label={title} className="flex flex-col gap-2 border-t pt-3">
			<h3 className="m-0 text-base leading-6 font-semibold">{title}</h3>
			<AdviceList {...props} />
			{isBiodynamic && (
				<>
					<OrganicSo2Limit vat={vat} />
					<div>
						<HideOrganicOptions vatId={vat.id} />
					</div>
				</>
			)}
		</section>
	);
}

function AdviceList({ advice, ...props }: AdviceListProps) {
	return (
		<ul className="m-0 flex list-none flex-col gap-2 p-0 empty:hidden">
			{advice.map((item, index) => (
				<li key={item.id}>
					<AdviceItem {...props} item={item} isOpen={index === 0} />
				</li>
			))}
		</ul>
	);
}

function AdviceItem({
	vat,
	statuses,
	item: { id, level },
	isOpen,
	onRecord,
}: Omit<AdviceListProps, "advice"> & { item: Advice; isOpen: boolean }) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
	const { title, text } = texts.advice.items[id];
	const { min, max } = TEMPERATURE_RANGE[vat.color];

	const renderRecord = (advised: AdvisedAddition) => (
		<Button
			key={advised}
			variant="outline"
			className="h-11"
			onClick={() => onRecord(advised)}
		>
			{getRecordLabel(advised, texts)}
		</Button>
	);

	return (
		<details open={isOpen} className="group rounded-md border">
			<summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
				<span className="flex min-w-0 flex-1 flex-col gap-1">
					<span className="text-base leading-5 font-semibold">{title}</span>
					<AdviceLevel level={level} />
				</span>
				<ChevronDown
					aria-hidden="true"
					className="size-5 flex-none text-muted-foreground group-open:rotate-180"
				/>
			</summary>
			<div className="flex flex-col gap-2 px-3 pb-3">
				<p className={ADVICE_TEXT}>
					{fillText(text, {
						min: String(min),
						max: String(max),
						sugar: formatNumber(getSugarTest(vat)?.sugarGL ?? 0, locale),
					})}
				</p>
				<AdviceDetails
					id={id}
					vat={vat}
					statuses={statuses}
					renderRecord={renderRecord}
				/>
				<div className="flex flex-wrap gap-2 empty:hidden">
					{RECORDED_FROM[id]?.map(renderRecord)}
					{ASKS_FOR_READING.includes(id) && (
						<Button
							variant="outline"
							className="h-11"
							onClick={() => onRecord("READING")}
						>
							{texts.readings.newTitle}
						</Button>
					)}
				</div>
				<AdviceSources sources={ADVICE_SOURCES[id]} />
			</div>
		</details>
	);
}
