import { ProfilePageContent } from "@/components/profile/profile-page-content";
import { requireCantinananaAccess } from "@/lib/cantinanana/require-access";
import { getLanguageAsLocale } from "@/lib/i18n/locale";

export default async function CantinananaProfilePage({
	params,
}: {
	params: Promise<{ lang: string }>;
}) {
	const { lang } = await params;
	const locale = getLanguageAsLocale(lang);
	await requireCantinananaAccess(locale);

	return <ProfilePageContent locale={locale} />;
}
