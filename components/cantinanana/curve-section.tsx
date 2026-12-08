import { Card } from "@/components/ui/card";
import { ExperimentalLabel } from "@/components/ui/experimental-label";
import { SECTION_TEXT } from "@/components/ui/typography";
import type { FermentationDetail } from "@/lib/cantinanana/data-fetcher";
import {
	type Curve,
	getBandPosition,
	getCurve,
} from "@/lib/cantinanana/fermentation-chart";
import { DAYS_TO_DRY } from "@/lib/cantinanana/fermentation-reference";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import { CurveChart } from "./curve-chart";
import { AdditionMarkers, CurveLegend } from "./curve-legend";

interface CurveSectionProps {
	vat: FermentationDetail;
	texts: TranslationType["cantinanana"];
}

export function CurveSection({ vat, texts }: CurveSectionProps) {
	const curve = getCurve(vat);

	return (
		<Card className="flex flex-col gap-3 p-4">
			<div className="flex flex-wrap items-center gap-2">
				<h2 className="m-0 text-lg leading-6 font-semibold">
					{texts.curve.title}
				</h2>
				<ExperimentalLabel />
			</div>
			{curve.points.length === 0 ? (
				<p className={SECTION_TEXT}>{texts.curve.empty}</p>
			) : (
				<CurveContent vat={vat} curve={curve} texts={texts} />
			)}
		</Card>
	);
}

function CurveContent({
	vat,
	curve,
	texts,
}: CurveSectionProps & { curve: Curve }) {
	return (
		<>
			<CurveLegend curve={curve} unit={vat.mustWeightUnit} texts={texts} />
			<CurveChart
				vat={{ color: vat.color, mustWeightUnit: vat.mustWeightUnit }}
				curve={curve}
			/>
			<AdditionMarkers markers={curve.markers} texts={texts} />
			<BandInWords vat={vat} curve={curve} texts={texts} />
			<p className="m-0 text-xs text-muted-foreground italic">
				{texts.curve.disclaimer}
			</p>
		</>
	);
}

function BandInWords({
	vat: { color, mode },
	curve,
	texts,
}: CurveSectionProps & { curve: Curve }) {
	if (curve.band.length === 0) {
		return null;
	}
	const position = getBandPosition(curve);
	const { fastest, slowest } = DAYS_TO_DRY[color];

	return (
		<p className="m-0 text-sm leading-5 text-neutral-700">
			{position && `${texts.curve.positions[position]} `}
			{texts.curve.daysToDry
				.replace("{fastest}", String(fastest))
				.replace("{slowest}", String(slowest[mode]))}
		</p>
	);
}
