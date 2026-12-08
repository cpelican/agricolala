"use client";

import { useTranslations } from "@/contexts/translations-context";
import type { AppId } from "@/lib/app-shell";
import { AppIcon } from "./app-icon";

// Same as the welcome header: 20px bold, dark green held to 30% then lime.
const WORDMARK =
	"wordmark-gradient text-xl leading-6 font-bold tracking-[-0.01em]";

/** The app's icon and name, as shown in the header. */
export function AppTitle({ app }: { app: AppId }) {
	const { t } = useTranslations();

	return (
		<>
			<AppIcon app={app} priority />
			<span className={WORDMARK}>{t(`apps.${app}.name`)}</span>
		</>
	);
}
