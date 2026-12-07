"use client";

import { RouteErrorContent } from "@/components/layout/route-error-content";
import { useTranslations } from "@/contexts/translations-context";

interface PageErrorContentProps {
	onRetry: () => void;
	homeHref?: string;
}

export function PageErrorContent({ onRetry, homeHref }: PageErrorContentProps) {
	const { t } = useTranslations();

	return (
		<RouteErrorContent
			title={t("errors.page.title")}
			description={t("errors.page.description")}
			tryAgainLabel={t("errors.page.tryAgain")}
			backHomeLabel={t("errors.page.backHome")}
			homeHref={homeHref}
			onRetry={onRetry}
		/>
	);
}
