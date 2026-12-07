"use client";

import { PageErrorContent } from "@/components/layout/page-error-content";
import { apps } from "@/lib/app-shell";

export default function ErrorPage({ reset }: { reset: () => void }) {
	return (
		<PageErrorContent onRetry={reset} homeHref={apps.cantinanana.homeHref} />
	);
}
