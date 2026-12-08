import Image from "next/image";
import type { AppId } from "@/lib/app-shell";

const appIcons = {
	agricolala: { src: "/1.png", width: 40, height: 43 },
	cantinanana: { src: "/cantinanana.png", width: 119, height: 160 },
} as const satisfies Record<
	AppId,
	{ src: string; width: number; height: number }
>;

export function AppIcon({ app, priority }: { app: AppId; priority?: boolean }) {
	return (
		<Image
			{...appIcons[app]}
			alt=""
			className="size-7 shrink-0 object-contain"
			priority={priority}
		/>
	);
}
