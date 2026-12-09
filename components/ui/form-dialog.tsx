"use client";

import { type ReactNode, useEffect, useRef } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

const NO_ERRORS: ReadonlySet<string> = new Set();

const FIRST_ERROR = '[aria-invalid="true"], [role="alert"], [data-form-error]';

/**
 * After a refused save, moves focus to the first refused field, so a screen reader reads
 * its error out. An error that belongs to no single field is only scrolled to.
 */
function focusFirstError(fields: HTMLElement) {
	const first = fields.querySelector(FIRST_ERROR);
	if (!(first instanceof HTMLElement)) {
		return;
	}
	// A group of choices takes focus on its chosen tile, or on its first one.
	const target = first.matches("input, textarea, select, button")
		? first
		: first.querySelector<HTMLElement>('[tabindex="0"], button, input');
	first.scrollIntoView({ block: "center" });
	target?.focus({ preventScroll: true });
}

/** A form that fills a phone's screen, with its buttons always in reach. Mount it while open. */
export function FormDialog({
	title,
	description,
	onClose,
	onSubmit,
	errors = NO_ERRORS,
	isSaving = false,
	footer,
	children,
}: {
	title: string;
	description: string;
	onClose: () => void;
	onSubmit: () => void;
	/** The refused fields: the first one scrolls into view. */
	errors?: ReadonlySet<string>;
	/** Keeps the form open until the save has worked or failed. */
	isSaving?: boolean;
	footer: ReactNode;
	children: ReactNode;
}) {
	const fieldsRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		// Only scrolls: moving focus here would pull it away from a field being corrected.
		if (errors.size > 0) {
			fieldsRef.current
				?.querySelector(FIRST_ERROR)
				?.scrollIntoView({ block: "center" });
		}
	}, [errors]);

	return (
		<Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
			<DialogContent
				// A tap beside the form must not throw away what was typed.
				onInteractOutside={(event) => event.preventDefault()}
				className="flex h-dvh flex-col gap-0 p-0 sm:h-auto sm:max-h-[90vh]"
			>
				<DialogHeader className="border-b px-4 py-4 pr-12 text-left sm:px-6">
					<DialogTitle className="text-xl">{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<form
					noValidate
					className="flex min-h-0 flex-1 flex-col"
					onSubmit={(event) => {
						event.preventDefault();
						onSubmit();
						// The checks run before any await, so their errors are on screen by the next frame.
						requestAnimationFrame(() => {
							if (fieldsRef.current) {
								focusFirstError(fieldsRef.current);
							}
						});
					}}
				>
					<div
						ref={fieldsRef}
						className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-5 sm:px-6"
					>
						{children}
					</div>
					<div className="flex items-center justify-end gap-2 border-t px-4 py-3 sm:px-6">
						{footer}
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export const FOOTER_BUTTON = "h-12 px-5 text-base";
