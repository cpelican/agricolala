"use client";

import { FlaskConical } from "lucide-react";
import { useTranslations } from "@/contexts/translations-context";

export function ExperimentalLabel() {
	const { t } = useTranslations();
	return (
		<span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] leading-4 font-medium text-neutral-600">
			<FlaskConical className="size-3" aria-hidden />
			{t("coverage.experimental")}
		</span>
	);
}
