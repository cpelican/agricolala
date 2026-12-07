import { getTosStatus } from "@/lib/actions-tos";
import type { Locale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";
import { TosPrompt } from "./tos-prompt";

/** Asks users who have not accepted the terms yet to accept them. */
export async function TosCheck({ locale }: { locale: Locale }) {
	const status = await getTosStatus();
	if (!status.success || status.tosAccepted) {
		return null;
	}

	return <TosPrompt legal={tServer(locale).legal} />;
}
