import { ChevronLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { AdditionsSection } from "@/components/cantina/additions-section";
import { AdviceSection } from "@/components/cantina/advice-section";
import { CurveSection } from "@/components/cantina/curve-section";
import { ReadingsSection } from "@/components/cantina/readings-section";
import { So2Section } from "@/components/cantina/so2-section";
import { VatStatus } from "@/components/cantina/vat-status";
import { VatSummary } from "@/components/cantina/vat-summary";
import { VatType } from "@/components/cantina/vat-type";
import { Header } from "@/components/layout/header";
import { LocaleLink } from "@/components/locale/locale-link";
import { sections } from "@/lib/app-shell";
import { getFermentation } from "@/lib/cantina/data-fetcher";
import { getAdvice } from "@/lib/cantina/fermentation-advice";
import { isWaitingToStart } from "@/lib/cantina/fermentation-curve";
import {
	formatAgo,
	formatReading,
	formatTimeInVat,
} from "@/lib/cantina/format";
import { requireCantinaAccess } from "@/lib/cantina/require-access";
import { getLanguageAsLocale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";

export default async function FermentationPage({
	params,
}: {
	params: Promise<{ lang: string; id: string }>;
}) {
	const { lang, id } = await params;
	const locale = getLanguageAsLocale(lang);
	const session = await requireCantinaAccess(locale);
	const vat = await getFermentation(id, session.user.id);
	if (!vat) {
		notFound();
	}

	const texts = tServer(locale).cantina;
	const now = new Date();
	const advice = getAdvice(vat, now);
	const lastReading = vat.readings.at(0);

	return (
		<>
			<LocaleLink
				href={sections.cantina.homeHref}
				className="mt-2 -mb-5 ml-2 inline-flex h-11 items-center gap-0.5 rounded-md px-2 text-sm font-medium text-primary no-underline"
			>
				<ChevronLeft aria-hidden="true" className="size-[18px]" />
				{texts.vats.title}
			</LocaleLink>
			<Header
				title={vat.name}
				eyebrow={formatTimeInVat(
					vat.filledAt,
					isWaitingToStart(advice.statuses),
					now,
					locale,
					texts,
				)}
			/>
			{/* Room at the bottom for the floating "Add reading" button. */}
			<div className="flex flex-col gap-4 px-4 pb-24">
				<VatType vat={vat} locale={locale} texts={texts} />
				<VatStatus vat={vat} now={now} />
				<AdviceSection vat={vat} advice={advice} />
				{lastReading && (
					<p className="m-0 flex flex-col gap-0.5">
						<span className="text-[13px] leading-[18px] text-neutral-600">
							{texts.vat.lastReading} ·{" "}
							{formatAgo(lastReading.measuredAt, now, locale)}
						</span>
						<span className="text-2xl leading-8 font-semibold tabular-nums">
							{formatReading(lastReading, vat.mustWeightUnit, locale, texts)}
						</span>
					</p>
				)}
				<CurveSection vat={vat} texts={texts} />
				<ReadingsSection vat={vat} />
				<AdditionsSection vat={vat} />
				<So2Section vat={vat} phase={advice.phase} />
				<VatSummary vat={vat} locale={locale} texts={texts} />
			</div>
		</>
	);
}
