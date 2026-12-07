import { ProfilePageContent } from "@/components/profile/profile-page-content";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export default async function CantinananaProfilePage({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;

	return <ProfilePageContent locale={getLanguageAsLocale(lang)} />;
}
