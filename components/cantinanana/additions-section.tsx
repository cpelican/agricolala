"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SECTION_TEXT } from "@/components/ui/typography";
import { useTranslations } from "@/contexts/translations-context";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import { formatNumber } from "@/lib/cantinanana/format";
import { AdditionDialog, type VatAddition } from "./addition-dialog";
import { AdditionIcon } from "./addition-icon";
import { useLocalDateFormat } from "./local-date";
import { EditButton } from "./readings-section";

/** What went into the vat, newest first. */
export function AdditionsSection({
	vat,
}: {
	vat: Pick<FermentationDetail, "id" | "additions">;
}) {
	const { translations, locale } = useTranslations();
	const texts = translations.cantinanana;
	const { formatDateTime } = useLocalDateFormat();
	// "new", the addition being edited, or null when the dialog is closed.
	const [opened, setOpened] = useState<VatAddition | "new" | null>(null);

	const describe = ({ dose, doseUnit, productName, organic }: VatAddition) =>
		[
			dose !== null &&
				doseUnit !== null &&
				`${formatNumber(dose, locale)} ${texts.doseUnits[doseUnit]}`,
			productName,
			organic && texts.additions.organic,
		]
			.filter(Boolean)
			.join(" · ");

	return (
		<Card className="flex flex-col gap-2 p-4">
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
				<ul className="m-0 list-none p-0">
					{vat.additions.map((addition) => {
						const kind = texts.additionKinds[addition.kind];
						const date = formatDateTime(addition.addedAt);
						const description = describe(addition);
						return (
							<li
								key={addition.id}
								className="flex items-center gap-3 border-b py-2 last:border-b-0"
							>
								<span className="flex size-10 flex-none items-center justify-center rounded-md bg-primary-50 text-primary-700">
									<AdditionIcon kind={addition.kind} />
								</span>
								<span className="flex min-w-0 flex-1 flex-col text-sm leading-5">
									<span className="font-semibold">{kind}</span>
									{description && (
										<span className="break-words">{description}</span>
									)}
									<span className="text-[13px] text-neutral-600">{date}</span>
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
					vatId={vat.id}
					addition={opened === "new" ? undefined : opened}
					onClose={() => setOpened(null)}
				/>
			)}
		</Card>
	);
}
