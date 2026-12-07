"use client";

import { RouteErrorContent } from "@/components/layout/route-error-content";
import { useTranslations } from "@/contexts/translations-context";
import { apps } from "@/lib/app-shell";

interface ErrorPageProps {
	error: Error & { digest?: string };
	reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
	const { t } = useTranslations();

	return (
		<RouteErrorContent
			title={t("errors.page.title")}
			description={t("errors.page.description")}
			tryAgainLabel={t("errors.page.tryAgain")}
			backHomeLabel={t("errors.page.backHome")}
			homeHref={apps.cantinanana.homeHref}
			onRetry={reset}
		/>
	);
}
