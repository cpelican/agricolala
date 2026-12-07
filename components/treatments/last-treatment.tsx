"use client";

import { useTranslations } from "@/contexts/translations-context";
import { useIsHydrated } from "@/hooks/use-is-hydrated";

/** Subtitle of the treatments page: the day of the latest treatment, as its card shows it. */
export function LastTreatment({ appliedDate }: { appliedDate: Date }) {
	const { t, locale } = useTranslations();
	const isHydrated = useIsHydrated();
	const day = new Intl.DateTimeFormat(locale, {
		day: "numeric",
		month: "short",
		year: "numeric",
		// Same day on the server and in its HTML, then the visitor's own time zone.
		timeZone: isHydrated ? undefined : "UTC",
	});

	return t("treatments.lastTreatment").replace(
		"{date}",
		day.format(new Date(appliedDate)),
	);
}
