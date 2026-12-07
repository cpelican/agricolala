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
export type AppId = "agricolala" | "cantinanana";

interface NavigationEntry {
	name: string;
	href: string;
	icon: LucideIcon;
	/** Leads to the other app: set apart from the app's own pages by a divider. */
	leavesApp?: boolean;
}

export const navigation = [
	{ name: "navigation.home", href: "/", icon: Home },
	{ name: "navigation.parcels", href: "/parcels", icon: Map },
	{ name: "navigation.treatments", href: "/treatments", icon: Calendar },
	{ name: "navigation.profile", href: "/profile", icon: User },
] satisfies NavigationEntry[];

export const cantinananaNavigation = [
	{ name: "cantinanana.navigation.vats", href: "/cantinanana", icon: Cylinder },
	{
		name: "cantinanana.navigation.profile",
		href: "/cantinanana/profile",
		icon: User,
	},
	{ name: "apps.agricolala.name", href: "/", icon: Leaf, leavesApp: true },
] satisfies NavigationEntry[];

export const apps = {
	agricolala: { title: "Agricolala", homeHref: "/", navigation },
	cantinanana: {
		title: "Cantinanana",
		homeHref: "/cantinanana",
		navigation: cantinananaNavigation,
	},
} satisfies Record<
	AppId,
	{ title: string; homeHref: string; navigation: NavigationEntry[] }
>;

export const inter = Inter({
	subsets: ["latin"],
	display: "swap",
	preload: true,
	adjustFontFallback: true,
});
