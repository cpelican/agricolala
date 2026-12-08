"use client";

import { FermentationStandard } from "@prisma/client";
import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import type { AdditionOutcome } from "@/lib/cantinanana/addition-data";
import { useSave } from "./use-save";

/**
 * Sends a form's answers. If the server first wants to know what the vat becomes, `sendOrAsk`
 * resolves to false and `question` asks, then sends the same answers again with the reply.
 */
export function useStandardQuestion<Answers>(
	send: (
		answers: Answers,
		standard?: FermentationStandard,
	) => Promise<AdditionOutcome>,
	onSaved: () => void,
) {
	const [asked, setAsked] = useState<{ answers: Answers } | null>(null);

	return {
		sendOrAsk: async (answers: Answers) => {
			const isSaved = (await send(answers)) === "SAVED";
			setAsked(isSaved ? null : { answers });
			return isSaved;
		},
		question: asked && (
			<StandardQuestion
				onAnswer={(standard) => send(asked.answers, standard)}
				onSaved={onSaved}
				onBack={() => setAsked(null)}
			/>
		),
	};
}

/**
 * Asks what a biodynamic vat becomes with yeast Demeter does not allow. Both answers save the
 * addition and look the same: the choice is the grower's. Mount it while open.
 */
function StandardQuestion({
	onAnswer,
	onSaved,
	onBack,
}: {
	onAnswer: (standard: FermentationStandard) => Promise<unknown>;
	onSaved: () => void;
	onBack: () => void;
}) {
	const { advice, additions } = useTranslations().translations.cantinanana;
	const texts = advice.standardQuestion;
	const { save, isSaving } = useSave();

	return (
		<AlertDialog open onOpenChange={(open) => !open && !isSaving && onBack()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{texts.title}</AlertDialogTitle>
					<AlertDialogDescription className="text-left text-base text-neutral-700">
						{texts.text}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<div className="flex flex-col gap-2">
					{[
						{ standard: FermentationStandard.ORGANIC, label: texts.organic },
						{ standard: FermentationStandard.BIODYNAMIC, label: texts.keep },
					].map(({ standard, label }) => (
						<Button
							key={standard}
							variant="outline"
							disabled={isSaving}
							className="h-auto min-h-12 text-base whitespace-normal"
							onClick={() =>
								void save(() => onAnswer(standard), additions.saved, onSaved)
							}
						>
							{label}
						</Button>
					))}
					<AlertDialogCancel
						disabled={isSaving}
						className="mt-0 h-12 border-0 text-base shadow-none"
					>
						{texts.back}
					</AlertDialogCancel>
				</div>
			</AlertDialogContent>
		</AlertDialog>
	);
}
