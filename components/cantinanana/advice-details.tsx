"use client";

import { FermentationStandard, WineColor } from "@prisma/client";
import { useTranslations } from "@/contexts/translations-context";
import { toMetabisulfite } from "@/lib/cantinanana/addition-data";
import { CRUSH_SO2_SOURCES } from "@/lib/cantinanana/advice-sources";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import {
	type Dose,
	formatDose,
	formatGrams,
	toGrams,
} from "@/lib/cantinanana/dose";
import {
	type AdviceId,
	type AdvisedAddition,
} from "@/lib/cantinanana/advice-levels";
import {
	FRESH_LEES_MAX_PERCENT,
	HULLS_DOSE,
} from "@/lib/cantinanana/fermentation-advice";
import { isConfirmedDry } from "@/lib/cantinanana/sugar-test";
import type { FermentationStatus } from "@/lib/cantinanana/fermentation-curve";
import {
	canSuggestSo2,
	capSo2Dose,
	CRUSH_SO2_DOSE,
	END_SO2_DOSE,
	getSo2Budget,
} from "@/lib/cantinanana/fermentation-so2";
import { fillText, formatNumber } from "@/lib/cantinanana/format";
import { ADVICE_TEXT, AdviceSources } from "./advice-notes";
import {
	GrapeHealthQuestion,
	TemperatureControlQuestion,
	VolumeQuestion,
} from "./detail-question";

interface DetailsProps {
	vat: FermentationDetail;
	statuses: FermentationStatus[];
	/** The button that records an addition, for an advice folded inside another. */
	renderRecord: (advised: AdvisedAddition) => React.ReactNode;
}

/** What an advice adds to its text: a dose with its limit, what to weigh, a question. */
export function AdviceDetails({
	id,
	...props
}: DetailsProps & { id: AdviceId }) {
	const Details = DETAILS[id];
	return Details ? <Details {...props} /> : null;
}

const DETAILS: Partial<Record<AdviceId, React.ComponentType<DetailsProps>>> = {
	COOL: TemperatureDetails,
	HEAT: TemperatureDetails,
	YEAST_HULLS: HullsDetails,
	AERATION_AND_HULLS: HullsDetails,
	RESTART_YEAST: RestartDetails,
	ORGANIC_YEAST: RestartDetails,
	FRESH_LEES: LeesDetails,
	CRUSH_ARGON: CrushSo2,
	END_SO2: EndSo2Details,
	NO_MORE_SO2: So2Limit,
	SO2_DOSE_MISSING: So2Limit,
};

function TemperatureDetails({ vat }: DetailsProps) {
	const { advice } = useTranslations().translations.cantinanana;
	return (
		<>
			{vat.color === WineColor.ROSE && (
				<p className={ADVICE_TEXT}>{advice.roseRange}</p>
			)}
			{vat.temperatureControl === null && (
				<TemperatureControlQuestion vatId={vat.id} />
			)}
		</>
	);
}

function HullsDetails({ vat }: DetailsProps) {
	const { translations, locale } = useTranslations();
	const { advice } = translations.cantinanana;
	const { max } = HULLS_DOSE;
	return (
		<>
			<p className={ADVICE_TEXT}>
				{fillText(advice.dose, { dose: formatDose(HULLS_DOSE, locale) })}{" "}
				{fillText(advice.hullsLimit, {
					limit: formatDose({ min: max, max }, locale),
				})}
			</p>
			{vat.volumeL === null ? (
				<VolumeQuestion vatId={vat.id} />
			) : (
				<p className={`${ADVICE_TEXT} font-semibold`}>
					{fillText(advice.grams, {
						litres: formatNumber(vat.volumeL, locale),
						grams: formatGrams(toGrams(HULLS_DOSE, vat.volumeL), locale),
					})}
				</p>
			)}
		</>
	);
}

/** What the OIV recommends before restarting a stuck vat, if there is room for SO₂. */
function RestartDetails({ vat, statuses }: DetailsProps) {
	const { advice } = useTranslations().translations.cantinanana;
	return statuses.includes("STUCK") && canSuggestSo2(getSo2Budget(vat)) ? (
		<p className={ADVICE_TEXT}>{advice.restartSo2}</p>
	) : null;
}

function LeesDetails({ vat }: DetailsProps) {
	const { translations, locale } = useTranslations();
	const { advice } = translations.cantinanana;
	return vat.volumeL === null ? (
		<VolumeQuestion vatId={vat.id} />
	) : (
		<p className={`${ADVICE_TEXT} font-semibold`}>
			{fillText(advice.leesLitres, {
				litres: formatNumber(
					Math.floor((vat.volumeL * FRESH_LEES_MAX_PERCENT) / 10) / 10,
					locale,
				),
			})}
		</p>
	);
}

function So2Limit({ vat }: Pick<DetailsProps, "vat">) {
	const { translations, locale } = useTranslations();
	const { addedMgL, limitMgL } = getSo2Budget(vat);
	return (
		<p className={ADVICE_TEXT}>
			{fillText(translations.cantinanana.advice.so2Limit, {
				added: formatNumber(addedMgL, locale),
				limit: formatNumber(limitMgL, locale),
			})}
		</p>
	);
}

/** A dose of SO₂ within the vat's limit, with what to weigh. */
function So2Dose({ vat, usual }: { vat: FermentationDetail; usual: Dose }) {
	const { translations, locale } = useTranslations();
	const { advice } = translations.cantinanana;
	const dose = capSo2Dose(usual, getSo2Budget(vat));
	if (!dose) {
		return <So2Limit vat={vat} />;
	}
	const metabisulfite = {
		min: toMetabisulfite(dose.min),
		max: toMetabisulfite(dose.max),
	};
	return (
		<>
			<p className={ADVICE_TEXT}>
				<span className="font-semibold">
					{formatDose(dose, locale)}{" "}
					{translations.cantinanana.additionKinds.SO2}
				</span>
				. {dose.max < usual.max && advice.cappedDose}
			</p>
			<So2Limit vat={vat} />
			{vat.volumeL === null ? (
				<VolumeQuestion vatId={vat.id} />
			) : (
				<p className={`${ADVICE_TEXT} font-semibold`}>
					{fillText(advice.so2Grams, {
						litres: formatNumber(vat.volumeL, locale),
						grams: formatGrams(toGrams(dose, vat.volumeL), locale),
						metabisulfite: formatGrams(
							toGrams(metabisulfite, vat.volumeL),
							locale,
						),
					})}
				</p>
			)}
		</>
	);
}

function EndSo2Details({ vat }: DetailsProps) {
	const { advice } = useTranslations().translations.cantinanana;
	return (
		<>
			{!isConfirmedDry(vat) && (
				<p className={`${ADVICE_TEXT} font-semibold`}>{advice.confirmEnd}</p>
			)}
			<So2Dose vat={vat} usual={END_SO2_DOSE} />
		</>
	);
}

/**
 * Never an advice of its own: folded, and only while the vat waits normally, since SO₂ can
 * delay the start. Gone once the vat has some.
 */
function CrushSo2({ vat, statuses, renderRecord }: DetailsProps) {
	const { advice } = useTranslations().translations.cantinanana;
	if (!statuses.includes("WAITING") || getSo2Budget(vat).hasSo2) {
		return null;
	}
	return (
		<details className="rounded-md border px-3">
			<summary className="flex min-h-11 cursor-pointer items-center text-sm text-neutral-700 underline">
				{advice.crushSo2}
			</summary>
			<div className="flex flex-col items-start gap-2 pb-3">
				<p className={ADVICE_TEXT}>{advice.crushSo2Text}</p>
				{vat.grapeHealth === null ? (
					<GrapeHealthQuestion vatId={vat.id} />
				) : (
					<So2Dose vat={vat} usual={CRUSH_SO2_DOSE[vat.grapeHealth]} />
				)}
				{renderRecord("SO2")}
				<AdviceSources sources={CRUSH_SO2_SOURCES} />
			</div>
		</details>
	);
}

/** What else changes with the organic rules, for a vat still biodynamic. */
export function OrganicSo2Limit({ vat }: Pick<DetailsProps, "vat">) {
	const { translations, locale } = useTranslations();
	const getLimit = (standard: FermentationStandard) =>
		getSo2Budget({ ...vat, standard }).limitMgL;
	const biodynamic = getLimit(FermentationStandard.BIODYNAMIC);
	const organic = getLimit(FermentationStandard.ORGANIC);
	return organic > biodynamic ? (
		<p className={ADVICE_TEXT}>
			{fillText(translations.cantinanana.advice.options.so2Limit, {
				organic: formatNumber(organic, locale),
				biodynamic: formatNumber(biodynamic, locale),
			})}
		</p>
	) : null;
}
