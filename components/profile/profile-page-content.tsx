import { Suspense } from "react";
import { Header } from "@/components/layout/header";
import type { Locale } from "@/lib/i18n/locale";
import { tServer } from "@/lib/i18n/server";
import { ProfileContentAsync } from "./profile-content-async";
import { ProfileSkeleton } from "./profile-skeleton";

/** The whole profile page, shown by each app inside its own layout. */
export function ProfilePageContent({ locale }: { locale: Locale }) {
	const { profile } = tServer(locale);

	return (
		<>
			<Header title={profile.title} subtitle={profile.accountSettings} />
			<Suspense fallback={<ProfileSkeleton />}>
				<ProfileContentAsync />
			</Suspense>
		</>
	);
}
