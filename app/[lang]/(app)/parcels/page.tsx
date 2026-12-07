import { requireAuth } from "@/lib/auth-utils";
import { tServer } from "@/lib/i18n/server";
import { getLanguageAsLocale, type Locale } from "@/lib/i18n/locale";
import { getParcels } from "@/lib/data-fetcher";
import { getParcelAreaM2 } from "@/lib/parcel-geometry";
import { formatNumber } from "@/lib/utils";
import { ParcelsContentAsync } from "@/components/parcels/parcels-content-async";
import { Suspense } from "react";
import { ParcelsSkeleton } from "@/components/parcels/parcels-skeleton";
import { Header } from "@/components/layout/header";

// "2 parcels, 0.08 ha"
async function ParcelsSummary({
	userId,
	locale,
}: {
	userId: string;
	locale: Locale;
}) {
	const parcels = await getParcels(userId);
	if (parcels.length === 0) return null;

	const { parcels: dict } = tServer(locale);
	const areaM2 = parcels.reduce((sum, p) => sum + getParcelAreaM2(p), 0);

	return (parcels.length === 1 ? dict.summaryOne : dict.summaryOther)
		.replace("{count}", String(parcels.length))
		.replace("{area}", formatNumber(areaM2 / 10_000, locale, 2));
}

export default async function ParcelsPage({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;
	const locale = getLanguageAsLocale(lang);
	const dict = tServer(locale);
	const session = await requireAuth();
	// The layout shows the waiting screen, but a request can ask for the page alone.
	if (!session.user.isAuthorized) {
		return null;
	}

	return (
		<>
			<Header
				title={dict.parcels.title}
				subtitle={
					<Suspense fallback={"\u00a0"}>
						<ParcelsSummary userId={session.user.id} locale={locale} />
					</Suspense>
				}
			/>
			<Suspense fallback={<ParcelsSkeleton />}>
				<ParcelsContentAsync userId={session.user.id} />
			</Suspense>
		</>
	);
}
