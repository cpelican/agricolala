"use client";

import { Fragment } from "react";
import { LocaleLink } from "@/components/locale/locale-link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { localeRegex } from "@/lib/i18n/locale";
import { useTranslations } from "@/contexts/translations-context";
import type { NavigationItem } from "./navigation-item";

export function BottomNavigation({ items }: { items: NavigationItem[] }) {
	const pathname = usePathname();
	const { t } = useTranslations();

	return (
		<nav className="fixed right-0 bottom-0 left-0 border-t border-border bg-white px-3 pt-2 pb-3 safe-area-pb">
			<div className="flex items-center gap-1">
				{items.map((item) => {
					const pathWithoutLocale = pathname.replace(localeRegex, "") || "/";
					const isActive = pathWithoutLocale === item.href;
					return (
						<Fragment key={item.name}>
							{item.leavesApp && (
								<span aria-hidden="true" className="h-8 w-px bg-border" />
							)}
							<LocaleLink
								href={item.href}
								prefetch
								className={cn(
									"flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs leading-4 transition-colors",
									isActive
										? "bg-primary-50 font-semibold text-primary-700"
										: "font-medium text-neutral-600 hover:text-neutral-900",
								)}
								aria-current={isActive ? "page" : undefined}
							>
								{item.icon}
								{t(item.name)}
							</LocaleLink>
						</Fragment>
					);
				})}
			</div>
		</nav>
	);
}
