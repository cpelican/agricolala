"use client";

import { RouteErrorContent } from "@/components/layout/route-error-content";
import { useTranslations } from "@/contexts/translations-context";

export function NotFoundContent({ homeHref }: { homeHref?: string }) {
	const { t } = useTranslations();

	return (
		<RouteErrorContent
			title={t("errors.notFound.title")}
			description={t("errors.notFound.description")}
			backHomeLabel={t("errors.notFound.backHome")}
			homeHref={homeHref}
		/>
	);
}
