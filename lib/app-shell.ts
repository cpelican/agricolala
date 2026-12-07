import {
	Calendar,
	Cylinder,
	Home,
	Leaf,
	type LucideIcon,
	Map,
	User,
	Wine,
} from "lucide-react";
import { Inter } from "next/font/google";

/** The products that share this deployment: the vineyard and the cellar. */
export type AppId = "agricolala" | "cantinanana";

/** A page of the app, or the entry that opens the app switcher (it has no page). */
type NavigationEntry = { name: string; icon: LucideIcon } & (
	| { href: string }
	| { opensAppSwitcher: true }
);

export const navigation = [
	{ name: "navigation.home", href: "/", icon: Home },
	{ name: "navigation.parcels", href: "/parcels", icon: Map },
	{ name: "navigation.treatments", href: "/treatments", icon: Calendar },
	{ name: "navigation.profile", href: "/profile", icon: User },
	{ name: "apps.cantinanana.name", opensAppSwitcher: true, icon: Wine },
] as const satisfies readonly NavigationEntry[];

export const cantinananaNavigation = [
	{ name: "cantinanana.navigation.vats", href: "/cantinanana", icon: Cylinder },
	{
		name: "cantinanana.navigation.profile",
		href: "/cantinanana/profile",
		icon: User,
	},
	{ name: "apps.agricolala.name", opensAppSwitcher: true, icon: Leaf },
] as const satisfies readonly NavigationEntry[];

export const apps = {
	agricolala: { title: "Agricolala", homeHref: "/", navigation },
	cantinanana: {
		title: "Cantinanana",
		homeHref: "/cantinanana",
		navigation: cantinananaNavigation,
	},
} as const satisfies Record<
	AppId,
	{ title: string; homeHref: string; navigation: readonly NavigationEntry[] }
>;

export const inter = Inter({
	subsets: ["latin"],
	display: "swap",
	preload: true,
	adjustFontFallback: true,
});
