"use client";

import type { PhenologicalStage } from "@prisma/client";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { FOOTER_BUTTON, FormDialog } from "@/components/ui/form-dialog";
import { useTranslations } from "@/contexts/translations-context";
import { StagePicker } from "./stage-picker";
import { useRecordStage } from "./use-record-stage";

interface UpdateStageDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	parcelId: string;
	parcelName: string;
	initialStage: PhenologicalStage | null;
}

// Records today's stage for one parcel, without a treatment. Mount it only while
// open so the picker starts from `initialStage` each time.
export function UpdateStageDialog({
	open,
	onOpenChange,
	parcelId,
	parcelName,
	initialStage,
}: UpdateStageDialogProps) {
	const { t } = useTranslations();
	const { recordStage, isSubmitting } = useRecordStage(parcelId);
	const [stage, setStage] = useState(initialStage);
	const reasonId = useId();

	const handleSave = async () => {
		if (stage && (await recordStage(stage))) {
			onOpenChange(false);
		}
	};

	if (!open) {
		return null;
	}

	return (
		<FormDialog
			title={t("phenology.updateStage")}
			description={t("phenology.updateStageDescription").replace(
				"{parcel}",
				parcelName,
			)}
			onClose={() => onOpenChange(false)}
			onSubmit={() => void handleSave()}
			isSaving={isSubmitting}
			footer={
				<>
					{/* Save stays disabled until a stage is picked: say so beside it. */}
					{!stage && (
						<p
							id={reasonId}
							className="m-0 mr-auto min-w-0 text-sm text-neutral-600"
						>
							{t("phenology.stageRequired")}
						</p>
					)}
					<Button
						type="button"
						variant="outline"
						className="h-12 px-4 text-base"
						onClick={() => onOpenChange(false)}
					>
						{t("phenology.cancel")}
					</Button>
					<Button
						type="submit"
						disabled={!stage || isSubmitting}
						aria-describedby={stage ? undefined : reasonId}
						className={FOOTER_BUTTON}
					>
						{t("phenology.save")}
					</Button>
				</>
			}
		>
			<StagePicker t={t} value={stage} onChange={setStage} />
		</FormDialog>
	);
}
