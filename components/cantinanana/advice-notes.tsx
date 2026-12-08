"use client";

import type { FermentationStandard } from "@prisma/client";
import { Leaf, TriangleAlert } from "lucide-react";
import { useTranslations } from "@/contexts/translations-context";
import { cn } from "@/lib/utils";

export const ADVICE_TEXT = "m-0 text-sm leading-5 text-neutral-700";

const LEVEL_STYLES = {
	BIODYNAMIC: {
		Icon: Leaf,
		color: "border-success-border bg-success-background text-success",
	},
	ORGANIC: {
		Icon: TriangleAlert,
		color: "border-warning-border bg-warning-background text-warning",
	},
};

/** Whether following an advice keeps or loses Demeter. */
export function AdviceLevel({ level }: { level: FermentationStandard }) {
	const { levels } = useTranslations().translations.cantinanana.advice;
	const { Icon, color } = LEVEL_STYLES[level];
	return (
		<span
			className={cn(
				"inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-xs leading-4 font-medium",
				color,
			)}
		>
			<Icon aria-hidden="true" className="size-3 flex-none" />
			{levels[level]}
		</span>
	);
}

export function AdviceSources({
	sources,
}: {
	sources: { label: string; url: string }[];
}) {
	const { advice } = useTranslations().translations.cantinanana;
	return (
		<p className="m-0 text-xs leading-5 text-neutral-600">
			{advice.sources}:{" "}
			{sources.map(({ label, url }, index) => (
				<span key={label}>
					{index > 0 && " · "}
					<a
						href={url}
						target="_blank"
						rel="noreferrer"
						className="text-primary-700 underline"
					>
						{label}
					</a>
				</span>
			))}
		</p>
	);
}

/** Something the grower must not miss before saving. */
export function Warning({ children }: { children: string }) {
	return (
		<p className="m-0 flex items-start gap-2 rounded-md border border-warning-border bg-warning-background px-3 py-2 text-sm leading-5 text-warning">
			<TriangleAlert aria-hidden="true" className="mt-0.5 size-4 flex-none" />
			{children}
		</p>
	);
}
