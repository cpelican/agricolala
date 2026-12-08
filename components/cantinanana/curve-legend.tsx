import { MustWeightUnit } from "@prisma/client";
import type { ReactNode } from "react";
import type {
	AdditionMarker,
	Curve,
} from "@/lib/cantinanana/fermentation-chart";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import { curveColors } from "./curve-colors";

type CellarTexts = TranslationType["cantinanana"];

function LegendItem({
	symbol,
	children,
}: {
	symbol: ReactNode;
	children: ReactNode;
}) {
	return (
		<li className="flex items-center gap-2">
			<svg aria-hidden="true" viewBox="0 0 24 12" className="h-3 w-6 flex-none">
				{symbol}
			</svg>
			{children}
		</li>
	);
}

const RangeSymbol = ({ fill, edge }: { fill: string; edge: string }) => (
	<rect x="0.5" y="0.5" width="23" height="11" fill={fill} stroke={edge} />
);

/** What each line and shaded area is, with its axis. */
export function CurveLegend({
	curve: { points, band, start },
	unit,
	texts,
}: {
	curve: Curve;
	unit: MustWeightUnit;
	texts: CellarTexts;
}) {
	const { curve: labels, measures, units } = texts;
	const { mustWeight, temperature, start: startColor } = curveColors;

	return (
		<ul className="m-0 grid list-none gap-x-4 gap-y-1.5 p-0 text-[13px] leading-[18px] text-neutral-700 sm:grid-cols-2">
			{points.some((point) => point.mustWeight !== null) && (
				<LegendItem
					symbol={
						<g fill={mustWeight.line} stroke={mustWeight.line}>
							<path d="M0 6h24" strokeWidth="2" />
							<circle cx="12" cy="6" r="3.5" />
						</g>
					}
				>
					{unit === MustWeightUnit.DENSITY
						? units.DENSITY
						: `${measures.mustWeight}, ${units[unit]}`}{" "}
					({labels.leftAxis})
				</LegendItem>
			)}
			{band.length > 0 && (
				<LegendItem symbol={<RangeSymbol {...mustWeight} />}>
					{labels.normalBand}
				</LegendItem>
			)}
			{points.some((point) => point.temperatureC !== null) && (
				<>
					<LegendItem
						symbol={
							<g fill={temperature.line} stroke={temperature.line}>
								<path d="M0 6h24" strokeWidth="2" strokeDasharray="5 4" />
								<path d="M12 2l4 7h-8z" />
							</g>
						}
					>
						{measures.temperature}, °C ({labels.rightAxis})
					</LegendItem>
					<LegendItem symbol={<RangeSymbol {...temperature} />}>
						{labels.normalTemperature}
					</LegendItem>
				</>
			)}
			{start !== null && (
				<LegendItem
					symbol={
						<g fill={startColor} stroke={startColor}>
							<path d="M12 0v12" strokeWidth="2" />
							<path d="M12 4l4 4-4 4-4-4z" stroke="none" />
						</g>
					}
				>
					{labels.start.replace("{day}", String(Math.floor(start)))}
				</LegendItem>
			)}
		</ul>
	);
}

/** The numbered markers in words: "1 Day 0: SO₂, Yeast". */
export function AdditionMarkers({
	markers,
	texts,
}: {
	markers: AdditionMarker[];
	texts: CellarTexts;
}) {
	if (markers.length === 0) {
		return null;
	}
	return (
		<ol className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-[13px] leading-[18px] text-neutral-700">
			{markers.map(({ number, day, kinds }) => (
				<li key={number} className="flex items-center gap-1.5">
					<span
						aria-hidden="true"
						className="flex size-[18px] flex-none items-center justify-center rounded-full text-[11px] font-semibold text-white"
						style={{ backgroundColor: curveColors.addition }}
					>
						{number}
					</span>
					{texts.vats.day.replace("{day}", String(day))}:{" "}
					{kinds.map((kind) => texts.additionKinds[kind]).join(", ")}
				</li>
			))}
		</ol>
	);
}
