"use client";

import { Trash2 } from "lucide-react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { useTranslations } from "@/contexts/translations-context";
import { cn } from "@/lib/utils";
import { FOOTER_BUTTON } from "./form-dialog";

/** Save and cancel, plus delete (with a confirmation) for something already saved. */
export function EditDialogFooter({
	isSaving,
	onCancel,
	deletion,
}: {
	isSaving: boolean;
	onCancel: () => void;
	deletion?: { title: string; onConfirm: () => void };
}) {
	const { form } = useTranslations().translations.cantinanana;

	return (
		<>
			{deletion && (
				<AlertDialog>
					<AlertDialogTrigger asChild>
						<Button
							type="button"
							variant="ghost"
							disabled={isSaving}
							className="mr-auto h-12 px-3 text-base text-destructive hover:bg-destructive/10 hover:text-destructive"
						>
							<Trash2 aria-hidden="true" />
							{form.delete}
						</Button>
					</AlertDialogTrigger>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>{deletion.title}</AlertDialogTitle>
							<AlertDialogDescription>
								{form.deleteDescription}
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter className="gap-2">
							<AlertDialogCancel className="mt-0 h-12 text-base">
								{form.cancel}
							</AlertDialogCancel>
							<AlertDialogAction
								onClick={deletion.onConfirm}
								className={buttonVariants({
									variant: "destructive",
									className: "h-12 text-base",
								})}
							>
								{form.delete}
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			)}
			<Button
				type="button"
				variant="outline"
				// Three buttons do not fit a phone in French; the dialog's X also cancels.
				className={cn("h-12 px-4 text-base", deletion && "max-sm:hidden")}
				onClick={onCancel}
			>
				{form.cancel}
			</Button>
			<Button type="submit" disabled={isSaving} className={FOOTER_BUTTON}>
				{form.save}
			</Button>
		</>
	);
}
