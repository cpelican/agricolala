import type { ReactNode } from "react";

/** A menu entry as the client menus get it: the icon is already rendered, because a
 * server component cannot pass an icon component as a prop. No `href`: the entry opens
 * the app switcher. */
export interface NavigationItem {
	name: string;
	icon: ReactNode;
	href?: string;
}
