"use client";

import {
	appLanguages,
	getLanguageAsLocale,
	getLocaleFromPathname,
	type Locale,
	localeRegex,
} from "@/lib/i18n/locale";
import { useTranslations } from "@/contexts/translations-context";
import { useRouter, usePathname } from "next/navigation";
import { updateUserLocale } from "@/lib/actions";

export function LanguageSwitcher() {
	const router = useRouter();
	const pathname = usePathname();
	const currentLocale = getLocaleFromPathname(pathname);
	const { t } = useTranslations();

	const redirectToLocale = (locale: Locale) => {
		const newPath = pathname.replace(localeRegex, `/${locale}`);
		router.push(newPath);
	};

	const changeLanguage = async (newLocale: Locale) => {
		// A choice made while the page is still hydrating can fire `change` twice: once with
		// the choice, then with the current language, which React has put back.
		if (newLocale === currentLocale) {
			return;
		}

		try {
			await updateUserLocale(newLocale);
			redirectToLocale(newLocale);
		} catch (error) {
			console.error("Error updating locale", error);
			// Still navigate even if database update fails
			redirectToLocale(newLocale);
		}
	};

	return (
		<select
			aria-label={t("profile.language")}
			value={currentLocale}
			onChange={(e) => changeLanguage(getLanguageAsLocale(e.target.value))}
			className="px-3 py-2 border rounded-md bg-white text-neutral-900"
		>
			{Object.values(appLanguages).map((locale) => (
				<option key={locale} value={locale}>
					{t(`profile.${locale}`)}
				</option>
			))}
		</select>
	);
}
