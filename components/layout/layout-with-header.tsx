import type { ReactNode } from "react";
import { LocaleLink } from "@/components/locale/locale-link";
import { type SectionId, sections } from "@/lib/app-shell";
import { AppSwitcher } from "./app-switcher";
import { AppTitle } from "./app-title";
import { BottomNavigation } from "./bottom-navigation";
import { SidebarNavigation } from "./sidebar-navigation";

interface LayoutWithHeaderProps {
	children: ReactNode;
	section: SectionId;
	/** Without the cellar, there is no section to switch to: Agricolala's name links home. */
	canOpenCantina?: boolean;
}

// One tree for both widths, so pages render once. Phone: header, page, fixed bottom menu.
// From `sm`: the header and menu form a sidebar, and only <main> scrolls.
export const LayoutWithHeader = ({
	children,
	section,
	canOpenCantina = true,
}: LayoutWithHeaderProps) => {
	return (
		<div className="min-h-screen bg-primary-10 pb-20 sm:grid sm:h-screen sm:grid-cols-[20rem_1fr] sm:pb-0">
			<div className="sm:border-r sm:border-sidebar-border sm:bg-sidebar">
				<header className="flex h-16 items-center border-b border-border px-4 sm:border-b-0">
					{canOpenCantina ? (
						<AppSwitcher currentSection={section} />
					) : (
						<LocaleLink
							href={sections[section].homeHref}
							className="flex items-center gap-2 rounded-md no-underline"
						>
							<AppTitle />
						</LocaleLink>
					)}
				</header>
				<nav className="hidden p-4 sm:block">
					<SidebarNavigation section={section} />
				</nav>
			</div>
			<main className="sm:overflow-auto sm:p-6">
				<div className="sm:mx-auto sm:max-w-3xl">{children}</div>
			</main>
			<BottomNavigation section={section} />
		</div>
	);
};
