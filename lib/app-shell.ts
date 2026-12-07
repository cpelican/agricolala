import {
	Calendar,
	Cylinder,
	Home,
	Leaf,
	type LucideIcon,
	Map,
	User,
} from "lucide-react";
import { Inter } from "next/font/google";

/** The products that share this deployment: the vineyard and the cellar. */
export const appIds = ["agricolala", "cantinanana"] as const;
export type AppId = (typeof appIds)[number];

interface NavigationEntry {
	name: string;
	href: string;
	icon: LucideIcon;
	/** Leads to the other app: set apart from the app's own pages by a divider. */
	leavesApp?: boolean;
}

/** Each app's home and menu. Its name is the translation `apps.<id>.name`. */
export const apps: Record<
	AppId,
	{ homeHref: string; navigation: NavigationEntry[] }
> = {
	agricolala: {
		homeHref: "/",
		navigation: [
			{ name: "navigation.home", href: "/", icon: Home },
			{ name: "navigation.parcels", href: "/parcels", icon: Map },
			{ name: "navigation.treatments", href: "/treatments", icon: Calendar },
			{ name: "navigation.profile", href: "/profile", icon: User },
		],
	},
	cantinanana: {
		homeHref: "/cantinanana",
		navigation: [
			{
				name: "cantinanana.navigation.vats",
				href: "/cantinanana",
				icon: Cylinder,
			},
			{ name: "navigation.profile", href: "/cantinanana/profile", icon: User },
			{ name: "apps.agricolala.name", href: "/", icon: Leaf, leavesApp: true },
		],
	},
};

export const inter = Inter({
	subsets: ["latin"],
	display: "swap",
	preload: true,
	adjustFontFallback: true,
});
