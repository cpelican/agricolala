"use client";

import { useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { useToast } from "@/hooks/use-toast";

/**
 * Runs a server action once at a time, then shows a toast: `successText`, or that it failed.
 * `onSaved` runs only when it worked. The action itself refreshes the page's data.
 */
export function useSave() {
	const { translations } = useTranslations();
	const { toast } = useToast();
	const [isSaving, setIsSaving] = useState(false);

	const save = async <Result>(
		action: () => Promise<Result>,
		successText: string,
		onSaved: (result: Result) => void,
	) => {
		if (isSaving) {
			return;
		}
		setIsSaving(true);
		try {
			const result = await action();
			toast({ title: successText });
			onSaved(result);
		} catch {
			toast({
				variant: "destructive",
				title: translations.cantinanana.form.saveFailed,
			});
		} finally {
			setIsSaving(false);
		}
	};

	return { save, isSaving };
}
