"use client";

import { createContext, type ReactNode, useContext } from "react";
import type { Locale } from "@/lib/i18n/locale";
import type { ClientDictionary } from "@/lib/i18n/server";

interface TranslationsContextType {
	t: (key: string) => string;
	// The whole client dictionary, for components that read nested values with their real types.
	translations: ClientDictionary;
	getArray: (key: string) => string[];
	locale: Locale;
	getSubstanceTranslation: (substanceName: string) => string;
}

const TranslationsContext = createContext<TranslationsContextType | null>(null);

// The server layout passes the dictionary, so the pages inside render on the server too.
export function TranslationsProvider({
	children,
	locale,
	translations,
}: {
	children: ReactNode;
	locale: Locale;
	translations: ClientDictionary;
}) {
	const t = (key: string): string => {
		// @ts-expect-error: this type would be really complicated
		return key.split(".").reduce((obj, k) => obj?.[k], translations) || key;
	};

	const getArray = (key: string): string[] => {
		// @ts-expect-error: this type would be really complicated
		const value = key.split(".").reduce((obj, k) => obj?.[k], translations);
		return Array.isArray(value) ? value : [];
	};

	const getSubstanceTranslation = (substanceName: string): string => {
		const key = `substances.${substanceName.toLowerCase()}`;
		const label = t(key);
		return label === key ? substanceName : label;
	};

	return (
		<TranslationsContext.Provider
			value={{
				t,
				translations,
				getArray,
				locale,
				getSubstanceTranslation,
			}}
		>
			{children}
		</TranslationsContext.Provider>
	);
}

export function useTranslations() {
	const context = useContext(TranslationsContext);
	if (!context) {
		throw new Error("useTranslations must be used within TranslationsProvider");
	}

	return context;
}
