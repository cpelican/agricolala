"use client";

import { LocaleLink } from "@/components/locale/locale-link";
import { usePathname } from "next/navigation";
import { localeRegex } from "@/lib/i18n/locale";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/contexts/translations-context";
import type { NavigationItem } from "./navigation-item";

export function SidebarNavigation({ items }: { items: NavigationItem[] }) {
	const pathname = usePathname();
	const { t } = useTranslations();

	return (
		<ul>
			{items.map((item) => {
				const pathWithoutLocale = pathname.replace(localeRegex, "") || "/";
				const isActive = pathWithoutLocale === item.href;
				return (
					<li
						key={item.name}
						className={cn(
							item.leavesApp && "mt-2 border-t border-sidebar-border pt-2",
						)}
					>
						<LocaleLink
							href={item.href}
							prefetch
							className={cn(
								"flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 transition-colors",
								isActive
									? "bg-primary-50 font-semibold text-primary-700"
									: "font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
							)}
							aria-current={isActive ? "page" : undefined}
						>
							{item.icon}
							{t(item.name)}
						</LocaleLink>
					</li>
				);
			})}
		</ul>
	);
}
