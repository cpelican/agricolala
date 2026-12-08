"use client";

import type { ReactNode } from "react";
import { EditDialogFooter } from "./edit-dialog-footer";
import { FormDialog } from "./form-dialog";
import { useSave } from "./use-save";

/** The form of a reading or an addition: a new one, or a saved one if `remove` is given. */
export function EntryDialog({
	texts,
	errors,
	getSave,
	remove,
	onClose,
	children,
}: {
	texts: Record<
		| "newTitle"
		| "editTitle"
		| "description"
		| "saved"
		| "deleteTitle"
		| "deleted",
		string
	>;
	errors: ReadonlySet<string>;
	/** Checks the answers. Returns what saves them, or null if one is refused. See `useSave`. */
	getSave: () => (() => Promise<unknown>) | null;
	remove?: () => Promise<void>;
	onClose: () => void;
	children: ReactNode;
}) {
	const { save, isSaving } = useSave();

	return (
		<FormDialog
			title={remove ? texts.editTitle : texts.newTitle}
			description={texts.description}
			onClose={onClose}
			onSubmit={() => {
				const action = getSave();
				if (action) {
					void save(action, texts.saved, onClose);
				}
			}}
			errors={errors}
			isSaving={isSaving}
			footer={
				<EditDialogFooter
					isSaving={isSaving}
					onCancel={onClose}
					deletion={
						remove && {
							title: texts.deleteTitle,
							onConfirm: () => void save(remove, texts.deleted, onClose),
						}
					}
				/>
			}
		>
			{children}
		</FormDialog>
	);
}
