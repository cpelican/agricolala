import { Cylinder } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { SECTION_TEXT } from "@/components/ui/typography";

export function VatsEmptyState({
	title,
	description,
	children,
}: {
	title: string;
	description: string;
	children: ReactNode;
}) {
	return (
		<div className="p-4">
			<Card className="flex flex-col items-center gap-4 px-6 pt-10 pb-8 text-center">
				<span className="flex size-24 items-center justify-center rounded-full bg-primary-50 text-primary-700">
					<Cylinder aria-hidden="true" strokeWidth={1.5} className="size-14" />
				</span>
				<h2 className="m-0 text-xl leading-7 font-semibold">{title}</h2>
				<p className={SECTION_TEXT}>{description}</p>
				{children}
			</Card>
		</div>
	);
}
