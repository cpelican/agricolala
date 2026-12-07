"use client";

import { Fragment } from "react";
import { LocaleLink } from "@/components/locale/locale-link";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/contexts/translations-context";
import { useAppNavigation } from "@/hooks/use-app-navigation";
import type { AppId } from "@/lib/app-shell";

export function BottomNavigation({ app }: { app: AppId }) {
	const items = useAppNavigation(app);
	const { t } = useTranslations();

	return (
		<nav className="fixed right-0 bottom-0 left-0 border-t border-border bg-white px-3 pt-2 pb-3 safe-area-pb">
			<div className="flex items-center gap-1">
				{items.map((item) => (
					<Fragment key={item.name}>
						{item.leavesApp && (
							<span aria-hidden="true" className="h-8 w-px bg-border" />
						)}
						<LocaleLink
							href={item.href}
							prefetch
							className={cn(
								"flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs leading-4 transition-colors",
								item.isActive
									? "bg-primary-50 font-semibold text-primary-700"
									: "font-medium text-neutral-600 hover:text-neutral-900",
							)}
							aria-current={item.isActive ? "page" : undefined}
						>
							<item.icon aria-hidden="true" className="size-[22px]" />
							{t(item.name)}
						</LocaleLink>
					</Fragment>
				))}
			</div>
		</nav>
	);
}
