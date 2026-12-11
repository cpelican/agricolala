import { ProfilePageContent } from "@/components/profile/profile-page-content";
import { requireCantinaAccess } from "@/lib/cantina/require-access";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export default async function CantinaProfilePage({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;
	const locale = getLanguageAsLocale(lang);
	await requireCantinaAccess(locale);

	return <ProfilePageContent locale={locale} />;
}
