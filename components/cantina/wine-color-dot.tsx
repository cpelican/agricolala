import type { WineColor } from "@prisma/client";
import { cn } from "@/lib/utils";

const dotColors: Record<WineColor, string> = {
	WHITE: "bg-[#f2d16b]",
	ROSE: "bg-[#f19aa0]",
	RED: "bg-[#7b1e3a]",
};

/** Always next to the colour's name. */
export function WineColorDot({ color }: { color: WineColor }) {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"size-2.5 flex-none rounded-full ring-1 ring-black/10",
				dotColors[color],
			)}
		/>
	);
}
