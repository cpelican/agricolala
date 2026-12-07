"use client";

import type { AppId } from "@/lib/app-shell";
import { LocaleLink } from "@/components/locale/locale-link";
import { usePathname } from "next/navigation";
import { localeRegex } from "@/lib/i18n/locale";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/contexts/translations-context";
import { AppSwitcher } from "./app-switcher";
import type { NavigationItem } from "./navigation-item";

const ITEM =
	"flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 transition-colors";
const INACTIVE =
	"font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900";

export function SidebarNavigation({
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
		<ul>
			{items.map((item) => {
				if (!item.href) {
					return (
						<li key={item.name}>
							<AppSwitcher
								currentApp={app}
								className={cn(ITEM, INACTIVE, "w-full")}
							>
								{item.icon}
								{t(item.name)}
							</AppSwitcher>
						</li>
					);
				}
				const isActive = pathWithoutLocale === item.href;
				return (
					<li key={item.name}>
						<LocaleLink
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
					</li>
				);
			})}
		</ul>
	);
}
