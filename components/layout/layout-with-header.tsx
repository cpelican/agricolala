import type { ReactNode } from "react";
import { LocaleLink } from "@/components/locale/locale-link";
import { type AppId, apps } from "@/lib/app-shell";
import { AppSwitcher } from "./app-switcher";
import { AppTitle } from "./app-title";
import { BottomNavigation } from "./bottom-navigation";
import { SidebarNavigation } from "./sidebar-navigation";

interface LayoutWithHeaderProps {
	children: ReactNode;
	app: AppId;
	/** Without the switcher, the app's name links to its home. */
	canSwitchApps?: boolean;
}

export const LayoutWithHeader = async ({
	children,
	app,
	canSwitchApps = true,
}: LayoutWithHeaderProps) => {
	const title = canSwitchApps ? (
		<AppSwitcher currentApp={app} />
	) : (
		<LocaleLink
			href={apps[app].homeHref}
			className="flex items-center gap-2 rounded-md no-underline"
		>
			<AppTitle app={app} />
		</LocaleLink>
	);

	return (
		<>
			<div className="sm:hidden min-h-screen bg-primary-10 pb-20">
				<header className="flex h-16 items-center border-b border-border px-4">
					{title}
				</header>

				<main>{children}</main>
				<BottomNavigation app={app} />
			</div>
			<div className="hidden sm:grid sm:grid-cols-[20rem_1fr] sm:h-screen">
				<nav className="bg-sidebar  border-r border-sidebar-border">
					<div className="flex h-16 items-center px-4">{title}</div>
					<div className="p-4">
						<SidebarNavigation app={app} />
					</div>
				</nav>
				<main className="overflow-auto bg-primary-10">
					<div className="p-6">
						<div className="max-w-3xl mx-auto">{children}</div>
					</div>
				</main>
			</div>
		</>
	);
};
