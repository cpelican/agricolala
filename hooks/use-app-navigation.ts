import { usePathname } from "next/navigation";
import { type AppId, apps } from "@/lib/app-shell";
import { localeRegex } from "@/lib/i18n/locale";

/** The app's menu entries, with the one for the current page marked active. */
export function useAppNavigation(app: AppId) {
	const pathWithoutLocale = usePathname().replace(localeRegex, "") || "/";

	return apps[app].navigation.map((entry) => ({
		...entry,
		isActive: pathWithoutLocale === entry.href,
	}));
}
