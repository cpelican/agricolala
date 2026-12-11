"use client";

import { LocaleLink } from "@/components/locale/locale-link";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/contexts/translations-context";
import { useAppNavigation } from "@/hooks/use-app-navigation";
import type { SectionId } from "@/lib/app-shell";

export function SidebarNavigation({ section }: { section: SectionId }) {
	const items = useAppNavigation(section);
	const { t } = useTranslations();

	return (
		<nav aria-label={t("navigation.label")} className="hidden p-4 sm:block">
			<ul>
				{items.map((item) => (
					<li key={item.name}>
						<LocaleLink
							href={item.href}
							prefetch
							className={cn(
								"flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 transition-colors",
								item.isActive
									? "bg-primary-50 font-semibold text-primary-700"
									: "font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
							)}
							aria-current={item.isActive ? "page" : undefined}
						>
							<item.icon aria-hidden="true" className="size-[22px]" />
							{t(item.name)}
						</LocaleLink>
					</li>
				))}
			</ul>
		</nav>
	);
}
