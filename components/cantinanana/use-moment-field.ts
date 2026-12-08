"use client";

import { useState } from "react";
import { toDateTimeInput } from "@/lib/cantinanana/date-inputs";

/**
 * A date and time field that starts at `saved`, or now for something new. The field only
 * holds minutes, so until the grower changes it, `getMoment` returns the exact moment.
 */
export function useMomentField(saved?: Date) {
	const [openedAt] = useState(() => new Date());
	const [typed, setTyped] = useState<string | null>(null);

	return {
		value: typed ?? toDateTimeInput(saved ?? openedAt),
		max: toDateTimeInput(openedAt),
		onChange: setTyped,
		getMoment: () => (typed === null ? (saved ?? new Date()) : new Date(typed)),
	};
}
