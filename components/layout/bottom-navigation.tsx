"use client";

import { LocaleLink } from "@/components/locale/locale-link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { localeRegex } from "@/lib/i18n/locale";
import type { AppId } from "@/lib/app-shell";
import { useTranslations } from "@/contexts/translations-context";
import { AppSwitcher } from "./app-switcher";
import type { NavigationItem } from "./navigation-item";

// Each entry is as wide as its label needs, then shares what is left: five equal columns
// would cut "Cantinanana" or "Trattamenti" on a small phone.
const ITEM =
	"flex min-h-[52px] flex-auto flex-col items-center justify-center gap-1 rounded-lg text-xs leading-4 transition-colors";
const INACTIVE = "font-medium text-neutral-600 hover:text-neutral-900";

export function BottomNavigation({
	app,
	items,
}: {
	app: AppId;
	items: NavigationItem[];
}) {
	const pathname = usePathname();
	const { t } = useTranslations();
	const pathWithoutLocale = pathname.replace(localeRegex, "") || "/";

	return (
		<nav className="fixed right-0 bottom-0 left-0 border-t border-border bg-white px-3 pt-2 pb-3 safe-area-pb">
			<div className="flex gap-1">
				{items.map((item) => {
					if (!item.href) {
						return (
							<AppSwitcher
								key={item.name}
								currentApp={app}
								className={cn(ITEM, INACTIVE)}
							>
								{item.icon}
								{t(item.name)}
							</AppSwitcher>
						);
					}
					const isActive = pathWithoutLocale === item.href;
					return (
						<LocaleLink
							key={item.name}
							href={item.href}
							prefetch
							className={cn(
								ITEM,
								isActive
									? "bg-primary-50 font-semibold text-primary-700"
									: INACTIVE,
							)}
							aria-current={isActive ? "page" : undefined}
						>
							{item.icon}
							{t(item.name)}
						</LocaleLink>
					);
				})}
			</div>
		</nav>
	);
}
