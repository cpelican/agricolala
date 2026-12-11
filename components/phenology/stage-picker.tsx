"use client";

import type { PhenologicalStage } from "@prisma/client";
import type { KeyboardEvent } from "react";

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

const STEP_BY_KEY: Record<string, number> = {
	ArrowRight: 1,
	ArrowDown: 1,
	ArrowLeft: -1,
	ArrowUp: -1,
};

/**
 * Radio keys: the arrows move to the previous or next stage and pick it, Home and End to the
 * first and last. The group is one Tab stop.
 */
function getStageForKey(key: string, current: number) {
	const last = PHENOLOGICAL_STAGES.length - 1;
	if (key === "Home") {
		return PHENOLOGICAL_STAGES[0];
	}
	if (key === "End") {
		return PHENOLOGICAL_STAGES[last];
	}
	const step = STEP_BY_KEY[key];
	if (step === undefined) {
		return null;
	}
	return PHENOLOGICAL_STAGES[(current + step + last + 1) % (last + 1)];
}

// Two rows (5 + 4) of small pictograms; tapping the selected stage again clears it.
export function StagePicker({
	t,
	value,
	suggested,
	onChange,
}: StagePickerProps) {
	// The Tab stop: the chosen stage, else the suggested one, else the first.
	const tabStop = value ?? suggested ?? PHENOLOGICAL_STAGES[0];

	const handleKeyDown = (
		event: KeyboardEvent<HTMLButtonElement>,
		focused: PhenologicalStage,
	) => {
		// Keys with a modifier are the browser's: Alt+Left goes back, Cmd+Left to the line start.
		const hasModifier =
			event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
		const next = getStageForKey(
			event.key,
			PHENOLOGICAL_STAGES.indexOf(focused),
		);
		if (!next || hasModifier) {
			return;
		}
		event.preventDefault();
		onChange(next);
		event.currentTarget.parentElement
			?.querySelector<HTMLElement>(`[data-stage="${next}"]`)
			?.focus();
	};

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
							data-stage={stage}
							tabIndex={stage === tabStop ? 0 : -1}
							onKeyDown={(event) => handleKeyDown(event, stage)}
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
