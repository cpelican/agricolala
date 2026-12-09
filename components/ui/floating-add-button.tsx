"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/** The round + button above the bottom bar, for adding to a list that is not empty. */
export function FloatingAddButton({
	label,
	onClick,
}: {
	label: string;
	onClick: () => void;
}) {
	return (
		<Button
			aria-label={label}
			onClick={onClick}
			size="icon"
			className="fixed right-4 bottom-[100px] z-10 size-14 rounded-full transition active:scale-95 [&_svg]:size-[26px]"
		>
			<Plus aria-hidden="true" />
		</Button>
	);
}
