/**
 * THE FIRST-PAINT BOOT READ (theme wave, 2026-11-04; localization wave): what
 * app/layout.tsx puts on <html> before any client code runs — the record's
 * appearance, the active theme (a preset or an imported file; Default when
 * the id is gone) with its color variables applied, and the UI language.
 * Read the record and only the selected custom file (the layout calls
 * connection() first, so this never bakes into a prerender).
 *
 * `firstRun` is the LANGUAGE GATE's trigger, not a formatting preference:
 * true only while no settings record exists at all. An install that already
 * has a record (any version) keeps its effective language and is never shown
 * the gate.
 */

import {
	DEFAULT_LOCALE,
	effectiveColors,
	isBuiltinThemeId,
	isLocale,
	resolveTheme,
	themeVars,
	type AppearanceSettings,
	type Locale,
	type Theme,
} from "../core";
import { themeStore } from "../store/themes.ts";
import { readSettings } from "../store/settings.ts";

/** Everything the layout needs for a flash-free first paint. */
export interface AppBoot {
	appearance: AppearanceSettings | undefined;
	theme: Theme;
	/** The CSS variables for <html style>. */
	vars: Record<string, string>;
	/** The learner-visible UI language (<html lang>). */
	locale: Locale;
	/** No settings record on disk: offer the language choice. */
	firstRun: boolean;
}

/** Read the record and selected custom file; resolve theme, vars and language. */
export function readBoot(): AppBoot {
	const record = readSettings();
	const appearance = record?.appearance;
	const id = appearance?.theme;
	const custom = id && !isBuiltinThemeId(id) ? themeStore.readTheme(id) : null;
	const theme = resolveTheme(id, custom ? [custom] : []);
	const stored = record?.general?.language;
	return {
		appearance,
		theme,
		vars: themeVars(effectiveColors(theme, appearance), theme.mode),
		locale: isLocale(stored) ? stored : DEFAULT_LOCALE,
		firstRun: record === null,
	};
}
