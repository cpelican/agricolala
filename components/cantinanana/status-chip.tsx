import {
	AlertTriangle,
	CheckCircle2,
	CircleHelp,
	CirclePause,
	Droplet,
	Flag,
	Clock,
	Hourglass,
	type LucideIcon,
	ThermometerSnowflake,
	ThermometerSun,
	TrendingDown,
	Waves,
} from "lucide-react";
import type { FermentationStatus } from "@/lib/cantinanana/fermentation-curve";
import type { TranslationType } from "@/lib/i18n/dictionaries";
import { cn } from "@/lib/utils";

const ALERT = "border-red-200 bg-red-50 text-red-700";
const WARNING = "border-warning-border bg-warning-background text-warning";
const SUCCESS = "border-success-border bg-success-background text-success";
const INFO = "border-info-border bg-info-background text-info";
const NEUTRAL = "border-border bg-muted text-neutral-700";

export const STATUS_STYLES: Record<
	FermentationStatus,
	{ Icon: LucideIcon; color: string }
> = {
	FAR_TOO_HOT: { Icon: AlertTriangle, color: ALERT },
	STUCK: { Icon: CirclePause, color: WARNING },
	NOT_STARTED: { Icon: Hourglass, color: WARNING },
	SLOWING: { Icon: TrendingDown, color: WARNING },
	TOO_HOT: { Icon: ThermometerSun, color: WARNING },
	TOO_COLD: { Icon: ThermometerSnowflake, color: WARNING },
	LOW_PH: { Icon: Droplet, color: WARNING },
	FINISHED: { Icon: Flag, color: INFO },
	TOO_FEW_READINGS: { Icon: CircleHelp, color: NEUTRAL },
	WAITING: { Icon: Clock, color: NEUTRAL },
	FERMENTING: { Icon: Waves, color: SUCCESS },
	NORMAL: { Icon: CheckCircle2, color: SUCCESS },
};

export function StatusChip({
	status,
	texts,
}: {
	status: FermentationStatus;
	texts: TranslationType["cantinanana"];
}) {
	const { Icon, color } = STATUS_STYLES[status];
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm leading-5 font-medium whitespace-nowrap",
				color,
			)}
		>
			<Icon aria-hidden="true" className="size-4 flex-none" />
			{texts.statuses[status].label}
		</span>
	);
}
