"use client";

import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { LocaleLink } from "@/components/locale/locale-link";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { useTranslations } from "@/contexts/translations-context";
import { type SectionId, sectionIds, sections } from "@/lib/app-shell";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";
import { AppTitle } from "./app-title";

/** Agricolala's name in the header: it opens the sections, Vineyard and Cellar. */
export function AppSwitcher({ currentSection }: { currentSection: SectionId }) {
	const { t } = useTranslations();
	const [open, setOpen] = useState(false);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger className="-ml-1 flex h-12 items-center gap-2 rounded-md pr-2 pl-1 text-neutral-500 hover:bg-neutral-100 data-[state=open]:bg-neutral-100">
				<AppTitle />
				<span className="sr-only">{t("sections.change")}</span>
				<ChevronDown aria-hidden="true" className="size-[18px]" />
			</PopoverTrigger>
			<PopoverContent
				align="start"
				collisionPadding={12}
				aria-label={t("sections.title")}
				className="flex w-64 max-w-[calc(100vw-1.5rem)] flex-col gap-1 rounded-lg p-2"
			>
				{sectionIds.map((section) => {
					const isCurrent = section === currentSection;
					return (
						<LocaleLink
							key={section}
							href={sections[section].homeHref}
							onClick={() => setOpen(false)}
							aria-current={isCurrent ? "true" : undefined}
							className={cn(
								"flex min-h-12 items-center gap-3 rounded-md p-2 no-underline transition-colors",
								isCurrent
									? "bg-primary-50 text-primary-700"
									: "text-neutral-950 hover:bg-neutral-100",
							)}
						>
							<span
								className={cn(
									"flex size-9 shrink-0 items-center justify-center rounded-lg border bg-white",
									isCurrent ? "border-primary-200" : "border-border",
								)}
							>
								<AppIcon section={section} />
							</span>
							<span className="min-w-0 flex-1 text-base leading-6 font-semibold">
								{t(`sections.${section}`)}
							</span>
							{isCurrent && (
								<Check aria-hidden="true" className="size-[18px] shrink-0" />
							)}
						</LocaleLink>
					);
				})}
			</PopoverContent>
		</Popover>
	);
}
