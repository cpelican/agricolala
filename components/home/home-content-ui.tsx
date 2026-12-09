"use client";

import { Plus } from "lucide-react";
import { LocaleLink } from "@/components/locale/locale-link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useTranslations } from "@/contexts/translations-context";

export function HomeContentUI() {
	const { t } = useTranslations();
	return (
		<div className="pt-4">
			<EmptyState title={t("home.welcome")} description={t("home.description")}>
				<Button asChild className="h-12 px-5 text-base [&_svg]:size-5">
					<LocaleLink href="/parcels">
						<Plus aria-hidden="true" />
						{t("parcels.addParcel")}
					</LocaleLink>
				</Button>
			</EmptyState>
		</div>
	);
}
