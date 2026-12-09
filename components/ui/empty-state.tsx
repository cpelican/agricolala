import type { ReactNode } from "react";
import { SECTION_TEXT } from "@/components/ui/typography";

/** An empty list: what it is for, and the button that adds the first item. */
export function EmptyState({
	title,
	description,
	children,
}: {
	title: string;
	description: string;
	children: ReactNode;
}) {
	return (
		<div className="flex max-w-lg flex-col items-start gap-3 px-4 pb-6">
			<h2 className="m-0 text-xl leading-7 font-semibold">{title}</h2>
			<p className={SECTION_TEXT}>{description}</p>
			<div className="pt-2">{children}</div>
		</div>
	);
}
