import { usePathname } from "next/navigation";
import { type SectionId, sections } from "@/lib/app-shell";
import { localeRegex } from "@/lib/i18n/locale";

/** The section's menu entries, with the one for the current page marked active. */
export function useAppNavigation(section: SectionId) {
	const pathWithoutLocale = usePathname().replace(localeRegex, "") || "/";

	return sections[section].navigation.map((entry) => ({
		...entry,
		isActive: pathWithoutLocale === entry.href,
	}));
}
