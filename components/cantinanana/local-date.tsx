"use client";

import { useTranslations } from "@/contexts/translations-context";
import { useIsHydrated } from "@/hooks/use-is-hydrated";

const dayOptions = {
	day: "numeric",
	month: "short",
} satisfies Intl.DateTimeFormatOptions;

/** Formats a moment in the visitor's time zone (UTC in the server's HTML). */
export function useLocalDateFormat() {
	const { locale } = useTranslations();
	const timeZone = useIsHydrated() ? undefined : "UTC";
	const dateTime = new Intl.DateTimeFormat(locale, {
		...dayOptions,
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
		timeZone,
	});
	const day = new Intl.DateTimeFormat(locale, { ...dayOptions, timeZone });

	return {
		formatDateTime: (date: Date) => dateTime.format(date),
		formatDay: (date: Date) => day.format(date),
	};
}

export function LocalDay({ date }: { date: Date }) {
	return useLocalDateFormat().formatDay(date);
}
