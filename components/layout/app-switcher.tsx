"use client";

import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";
import { LocaleLink } from "@/components/locale/locale-link";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { EYEBROW } from "@/components/ui/typography";
import { useTranslations } from "@/contexts/translations-context";
import { type AppId, apps } from "@/lib/app-shell";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";

// Same as the welcome header: 20px bold, dark green held to 30% then lime.
const WORDMARK =
	"wordmark-gradient text-xl leading-6 font-bold tracking-[-0.01em]";

const appIds = ["agricolala", "cantinanana"] as const satisfies AppId[];

/** The app's icon and name in the header: they open "Your apps". */
export function AppSwitcher({ currentApp }: { currentApp: AppId }) {
	const { t } = useTranslations();
	const [open, setOpen] = useState(false);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger className="-ml-1 flex h-12 items-center gap-2 rounded-md pr-2 pl-1 text-neutral-500 hover:bg-neutral-100 data-[state=open]:bg-neutral-100">
				<AppIcon app={currentApp} priority />
				<span className={WORDMARK}>{apps[currentApp].title}</span>
				<span className="sr-only">{t("apps.change")}</span>
				<ChevronDown aria-hidden="true" className="size-[18px]" />
			</PopoverTrigger>
			<PopoverContent
				align="start"
				collisionPadding={12}
				aria-label={t("apps.title")}
				className="flex w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-1 rounded-lg p-2"
			>
				<p className={`m-0 px-2 pt-2 pb-1 ${EYEBROW}`}>{t("apps.title")}</p>
				{appIds.map((app) => {
					const isCurrent = app === currentApp;
					return (
						<LocaleLink
							key={app}
							href={apps[app].homeHref}
							onClick={() => setOpen(false)}
							aria-current={isCurrent ? "true" : undefined}
							className={cn(
								"flex min-h-16 items-center gap-3 rounded-md p-2 no-underline transition-colors",
								isCurrent
									? "bg-primary-50 text-primary-700"
									: "text-neutral-950 hover:bg-neutral-100",
							)}
						>
							<span
								className={cn(
									"flex size-10 shrink-0 items-center justify-center rounded-lg border bg-white",
									isCurrent ? "border-primary-200" : "border-border",
								)}
							>
								<AppIcon app={app} />
							</span>
							<span className="flex min-w-0 flex-1 flex-col gap-0.5">
								<span className="text-base leading-6 font-semibold">
									{t(`apps.${app}.name`)}
								</span>
								<span
									className={cn(
										"text-[13px] leading-[18px]",
										!isCurrent && "text-neutral-600",
									)}
								>
									{t(`apps.${app}.description`)}
								</span>
							</span>
							{isCurrent ? (
								<Check aria-hidden="true" className="size-[18px] shrink-0" />
							) : (
								<ChevronRight
									aria-hidden="true"
									className="size-[18px] shrink-0 text-neutral-600"
								/>
							)}
						</LocaleLink>
					);
				})}
				<p className="m-0 px-2 pt-1 pb-2 text-xs leading-4 text-neutral-600">
					{t("apps.sameAccount")}
				</p>
			</PopoverContent>
		</Popover>
	);
}
