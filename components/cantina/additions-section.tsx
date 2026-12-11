"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FOCUS_AREA } from "@/lib/focus-area";
import { Card } from "@/components/ui/card";
import { SECTION_TEXT } from "@/components/ui/typography";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationDetail } from "@/lib/cantina/data-fetcher";
import { formatNumber } from "@/lib/cantina/format";
import { AdditionDialog } from "./addition-dialog";
import type { VatAddition } from "./addition-form";
import { useLocalDateFormat } from "./local-date";
import { EditButton } from "./readings-section";

/** What went into the vat, newest first. */
export function AdditionsSection({
	vat,
}: {
	vat: Pick<FermentationDetail, "id" | "standard" | "color" | "additions">;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantina;
	const { formatDateTime } = useLocalDateFormat();
	// "new", the addition being edited, or null when the dialog is closed.
	const [opened, setOpened] = useState<VatAddition | "new" | null>(null);

	const describe = ({ dose, doseUnit, productName, organic }: VatAddition) =>
		[
			dose !== null &&
				doseUnit !== null &&
				`${formatNumber(dose, locale)}\u00a0${texts.doseUnits[doseUnit]}`,
			productName,
			organic && texts.additions.organic,
		]
			.filter(Boolean)
			.join(", ");

	return (
		<Card {...FOCUS_AREA} className="flex flex-col gap-2 p-4">
			<div className="flex items-center justify-between gap-2">
				<h2 className="m-0 text-lg leading-6 font-semibold">
					{texts.additions.title}
				</h2>
				<Button
					variant="outline"
					className="h-11"
					onClick={() => setOpened("new")}
				>
					<Plus aria-hidden="true" />
					{texts.additions.add}
				</Button>
			</div>
			{vat.additions.length === 0 ? (
				<p className={SECTION_TEXT}>{texts.additions.empty}</p>
			) : (
				<ul aria-label={texts.additions.title} className="m-0 list-none p-0">
					{vat.additions.map((addition) => {
						const kind = texts.additionKinds[addition.kind];
						const date = formatDateTime(addition.addedAt);
						const description = describe(addition);
						return (
							<li
								key={addition.id}
								className="flex items-center gap-2 border-b py-0.5 text-sm leading-5 last:border-b-0"
							>
								<span className="w-26 flex-none text-neutral-700">{date}</span>
								<span className="min-w-0 flex-1 py-1.5 break-words">
									<span className="font-semibold">{kind}</span> {description}
								</span>
								<EditButton
									label={texts.additions.edit
										.replace("{kind}", kind)
										.replace("{date}", date)}
									onClick={() => setOpened(addition)}
								/>
							</li>
						);
					})}
				</ul>
			)}
			{opened && (
				<AdditionDialog
					vat={vat}
					addition={opened === "new" ? undefined : opened}
					onClose={() => setOpened(null)}
				/>
			)}
		</Card>
	);
}
