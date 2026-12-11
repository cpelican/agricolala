"use client";

import { PageErrorContent } from "@/components/layout/page-error-content";
import { sections } from "@/lib/app-shell";

export default function ErrorPage({ reset }: { reset: () => void }) {
	return (
		<PageErrorContent onRetry={reset} homeHref={sections.cantina.homeHref} />
	);
}
