"use client";
/**
 * THE UI LANGUAGE PROVIDER (localization wave).
 *
 * Holds the learner-visible language for the whole shell, hands components a
 * bound translator, and keeps <html lang> in step. The FIRST paint is the
 * layout's job — app/layout.tsx server-renders <html lang> from the record
 * (src/server/app-boot.ts) and passes the same value here, so no frame ever
 * renders in the wrong language; this provider owns every live switch after
 * that (Settings → General, the first-run gate).
 *
 * Scope is deliberate: this localizes SHELL text (buttons, labels, messages).
 * Agent prompts and model-authored lesson content are not translatable here —
 * they follow the language the learner writes in (owner decision).
 *
 * Provider-less renders (unit tests, isolated components) fall back to
 * English, so a component never needs the provider merely to render.
 */

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
	DEFAULT_LOCALE,
	translator,
	type Locale,
	type Translator,
} from "@/src/core";

interface LocaleContextValue {
	locale: Locale;
	/** Switch the shell's language now (the caller owns persisting it). */
	setLocale: (locale: Locale) => void;
	/** The bound translator: `t("settings.general.language")`. */
	t: Translator;
}

const FALLBACK: LocaleContextValue = {
	locale: DEFAULT_LOCALE,
	setLocale: () => {},
	t: translator(DEFAULT_LOCALE),
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
	const [locale, setLocale] = useState<Locale>(initialLocale);
	// A server re-render (settings save, navigation) carries the record's
	// language; adopt it so two writers can never disagree for long.
	useEffect(() => setLocale(initialLocale), [initialLocale]);
	useEffect(() => {
		document.documentElement.lang = locale;
	}, [locale]);
	const value = useMemo(() => ({ locale, setLocale, t: translator(locale) }), [locale]);
	return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

/** The active language, its setter and the translator. */
export function useLocale(): LocaleContextValue {
	return useContext(LocaleContext) ?? FALLBACK;
}

/** The translator alone — the common case inside components. */
export function useT(): Translator {
	return useLocale().t;
}
