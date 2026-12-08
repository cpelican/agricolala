"use client";

import { PageErrorContent } from "@/components/layout/page-error-content";

export default function ErrorPage({ reset }: { reset: () => void }) {
	return <PageErrorContent onRetry={reset} />;
}
