import type { ReactNode } from "react";
import type { AppId } from "@/lib/app-shell";
import { AppSwitcher } from "./app-switcher";
import { BottomNavigation } from "./bottom-navigation";
import { SidebarNavigation } from "./sidebar-navigation";

interface LayoutWithHeaderProps {
	children: ReactNode;
	app: AppId;
}

export const LayoutWithHeader = async ({
	children,
	app,
}: LayoutWithHeaderProps) => {
	return (
		<>
			<div className="sm:hidden min-h-screen bg-primary-10 pb-20">
				<header className="flex h-16 items-center border-b border-border px-4">
					<AppSwitcher currentApp={app} />
				</header>

				<main>{children}</main>
				<BottomNavigation app={app} />
			</div>
			<div className="hidden sm:grid sm:grid-cols-[20rem_1fr] sm:h-screen">
				<nav className="bg-sidebar  border-r border-sidebar-border">
					<div className="flex h-16 items-center px-4">
						<AppSwitcher currentApp={app} />
					</div>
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
