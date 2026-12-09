"use client";

import type { PhenologicalStage } from "@prisma/client";

import { PHENOLOGICAL_STAGES } from "@/lib/phenology";
import { cn } from "@/lib/utils";
import { StageIcon } from "./stage-icon";

interface StagePickerProps {
	t: (key: string) => string;
	value: PhenologicalStage | null;
	// Outlined with a dashed border while nothing is selected.
	suggested?: PhenologicalStage | null;
	onChange: (stage: PhenologicalStage | null) => void;
}

// Two rows (5 + 4) of small pictograms; tapping the selected stage again clears it.
export function StagePicker({
	t,
	value,
	suggested,
	onChange,
}: StagePickerProps) {
	return (
		<div className="space-y-1">
			<div
				role="radiogroup"
				aria-label={t("phenology.title")}
				className="grid grid-cols-5 gap-1"
			>
				{PHENOLOGICAL_STAGES.map((stage) => {
					const isSelected = stage === value;
					const isSuggested = value === null && stage === suggested;
					return (
						<button
							key={stage}
							type="button"
							role="radio"
							aria-checked={isSelected}
							title={t(`phenology.stages.${stage}.description`)}
							onClick={() => onChange(isSelected ? null : stage)}
							className={cn(
								"flex flex-col items-center gap-0.5 rounded-lg border p-1 text-[11px] leading-tight transition-colors",
								isSelected
									? "border-primary bg-primary-50 font-medium text-primary-700 ring-1 ring-primary"
									: isSuggested
										? "border-dashed border-primary hover:bg-muted"
										: "border-border/60 hover:bg-muted",
							)}
						>
							<StageIcon stage={stage} className="h-9 w-9" />
							<span className="text-center">
								{t(`phenology.stages.${stage}.label`)}
							</span>
						</button>
					);
				})}
			</div>
			{value ? (
				<p className="text-xs text-muted-foreground">
					{t(`phenology.stages.${value}.description`)}
				</p>
			) : null}
		</div>
	);
}
