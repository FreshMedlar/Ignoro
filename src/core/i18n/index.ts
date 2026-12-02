/**
 * THE SHELL'S LOCALIZATION CORE (browser-safe: no node, no fs, no React).
 *
 * One locale at a time, full dictionaries, no lazy loading: both catalogs
 * are a few kilobytes and the shell needs them synchronously on first
 * paint. English is the source catalog (`en.ts`) — its keys ARE the type —
 * and the fallback for any key a locale is missing at runtime.
 *
 * The user's choice lives in the settings record (`general.language`) and
 * reaches this module through the boot read (app/layout.tsx) and the
 * LocaleProvider (components/i18n.tsx). Nothing here reads storage.
 *
 * Scope: LEARNER-VISIBLE shell text only. Server error bodies, agent
 * prompts and model-authored lesson content are deliberately not
 * translatable here (BACKEND STAYS ENGLISH — owner decision).
 */
import { en, type MessageKey } from "./en.ts";
import { it } from "./it.ts";

/** A supported UI language. Adding one means: a dictionary, a LOCALES row,
 *  and the settings sanitizer/parser change in one place. */
export type Locale = "en" | "it";

/** The default when the record names nothing: English. */
export const DEFAULT_LOCALE: Locale = "en";

/** The pickers' roster, in display order. Labels are ENDONYMS — a learner
 *  looking for their language must find it written the way they write it,
 *  in every UI language. */
export const LOCALES: readonly { code: Locale; label: string }[] = [
	{ code: "en", label: "English" },
	{ code: "it", label: "Italiano" },
];

const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = { en, it };

/** Narrow an unknown (settings record, request body) to a Locale. */
export function isLocale(value: unknown): value is Locale {
	return value === "en" || value === "it";
}

/** Interpolate `{name}` slots. Unknown slots stay verbatim (a visible
 *  defect beats a silent empty string). */
function interpolate(template: string, vars?: Record<string, string | number>): string {
	if (!vars) return template;
	return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
		Object.hasOwn(vars, name) ? String(vars[name]) : whole,
	);
}

/** The text for `key` in `locale`. Falls back to the English catalog, then
 *  to the key itself — a missing translation never renders as nothing. */
export function translate(
	locale: Locale,
	key: MessageKey,
	vars?: Record<string, string | number>,
): string {
	const text = DICTIONARIES[locale]?.[key] ?? en[key];
	return interpolate(text ?? key, vars);
}

/** The bound translator the shell components use: `tr("key", vars)`. */
export type Translator = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** Build a translator for one locale (what LocaleProvider hands out). */
export function translator(locale: Locale): Translator {
	return (key, vars) => translate(locale, key, vars);
}

export { en, it };
export type { MessageKey };
