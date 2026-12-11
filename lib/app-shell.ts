import {
	Calendar,
	Cylinder,
	Home,
	type LucideIcon,
	Map,
	User,
} from "lucide-react";

/** Agricolala's two sections: the vineyard and the cellar (Cantina). */
export const sectionIds = ["vineyard", "cantina"] as const;
export type SectionId = (typeof sectionIds)[number];

interface NavigationEntry {
	name: string;
	href: string;
	icon: LucideIcon;
}

/** Each section's home and menu. Its name is the translation `sections.<id>`. */
export const sections: Record<
	SectionId,
	{ homeHref: string; navigation: NavigationEntry[] }
> = {
	vineyard: {
		homeHref: "/",
		navigation: [
			{ name: "navigation.home", href: "/", icon: Home },
			{ name: "navigation.parcels", href: "/parcels", icon: Map },
			{ name: "navigation.treatments", href: "/treatments", icon: Calendar },
			{ name: "navigation.profile", href: "/profile", icon: User },
		],
	},
	cantina: {
		homeHref: "/cantina",
		navigation: [
			{
				name: "cantina.navigation.vats",
				href: "/cantina",
				icon: Cylinder,
			},
			{ name: "navigation.profile", href: "/cantina/profile", icon: User },
		],
	},
};
