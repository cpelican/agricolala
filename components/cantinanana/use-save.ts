"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "@/contexts/translations-context";
import { useToast } from "@/hooks/use-toast";

/**
 * Runs a server action once at a time, then shows a toast: `successText`, or that it failed.
 * An action that resolves to `false` has saved nothing yet: no toast, and the dialog stays.
 * `onSaved` runs only when it worked and the dialog is still open. The action itself refreshes the page's data.
 */
export function useSave() {
	const { translations } = useTranslations();
	const { toast } = useToast();
	const [isSaving, setIsSaving] = useState(false);
	const isMounted = useRef(false);
	useEffect(() => {
		isMounted.current = true;
		return () => {
			isMounted.current = false;
		};
	}, []);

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
			if (result === false) {
				return;
			}
			toast({ title: successText });
			if (isMounted.current) {
				onSaved(result);
			}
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
