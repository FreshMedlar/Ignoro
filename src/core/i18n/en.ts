/**
 * The ENGLISH source dictionary — the translation key catalog.
 *
 * This object is the source of truth for every key: `MessageKey` is derived
 * from it, and `it.ts` is typed `Record<MessageKey, string>`, so a missing
 * or misspelled Italian entry is a TYPECHECK failure, not a runtime gap.
 *
 * Keys are flat and surface-prefixed (`question.*`, `practice.*`, `plan.*`,
 * `settings.*`, `errors.*`) so a translator can read the UI area from the
 * key alone. Values may carry `{placeholder}` slots filled by
 * `translate()`; markup is never part of a value — components compose their
 * own elements around the string.
 *
 * Only LEARNER-VISIBLE text belongs here. Server/API error text, agent
 * prompts and model-authored lesson content stay English/verbatim by
 * design (see docs on localization).
 */
export const en = {
	// ─── first run ────────────────────────────────────────────────────────
	"firstRun.title": "Choose your language",
	"firstRun.body": "The app uses this for its buttons, labels and messages. You can change it later in Settings → General.",
	"firstRun.english": "English",
	"firstRun.italian": "Italiano",

	// ─── settings: general ────────────────────────────────────────────────
	"settings.general.title": "General",
	"settings.general.language": "Language",
	"settings.general.languageHint": "Buttons, labels and messages. Lesson content follows the language you write in.",
	"settings.general.autoUpdate": "Automatic updates",
	"settings.general.autoUpdateHint": "Check for updates at startup and every 24 hours. Manual checks always work.",
} as const;

/** Every translation key in the app. */
export type MessageKey = keyof typeof en;
