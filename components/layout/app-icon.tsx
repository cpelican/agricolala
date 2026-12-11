import Image from "next/image";
import type { SectionId } from "@/lib/app-shell";

const sectionIcons = {
	vineyard: { src: "/1.png", width: 40, height: 43 },
	cantina: { src: "/cantina.png", width: 119, height: 160 },
} as const satisfies Record<
	SectionId,
	{ src: string; width: number; height: number }
>;

/** Agricolala's leaf, or a section's picture in the section menu. */
export function AppIcon({
	section = "vineyard",
	priority,
}: {
	section?: SectionId;
	priority?: boolean;
}) {
	return (
		<Image
			{...sectionIcons[section]}
			alt=""
			className="size-7 shrink-0 object-contain"
			priority={priority}
		/>
	);
}
