import { ProfilePageContent } from "@/components/profile/profile-page-content";
import { requireAuth } from "@/lib/auth-utils";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export default async function ProfilePage({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;
	const session = await requireAuth();
	// The layout shows the waiting screen, but a request can ask for the page alone.
	if (!session.user.isAuthorized) {
		return null;
	}

	return <ProfilePageContent locale={getLanguageAsLocale(lang)} />;
}
