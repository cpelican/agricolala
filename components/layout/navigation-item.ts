import type { ReactNode } from "react";

/** A menu entry as the client menus get it: the icon is already rendered, because a
 * server component cannot pass an icon component as a prop. */
export interface NavigationItem {
	name: string;
	href: string;
	icon: ReactNode;
	leavesApp?: boolean;
}
