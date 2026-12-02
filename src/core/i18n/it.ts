/**
 * The ITALIAN dictionary. Typed against `MessageKey`, so it cannot drift
 * from the English catalog: a missing, extra or misspelled key fails
 * typecheck.
 *
 * Conventions: second person singular ("tu"), imperative where the English
 * is imperative, sentence case, no trailing period on labels/buttons. Keep
 * product nouns (Ignoro, plugin names) untranslated.
 */
import type { MessageKey } from "./en.ts";

export const it: Record<MessageKey, string> = {
	// ─── first run ────────────────────────────────────────────────────────
	"firstRun.title": "Scegli la lingua",
	"firstRun.body": "L'app la usa per pulsanti, etichette e messaggi. Puoi cambiarla quando vuoi in Impostazioni → Generali.",
	"firstRun.english": "English",
	"firstRun.italian": "Italiano",

	// ─── settings: general ────────────────────────────────────────────────
	"settings.general.title": "Generali",
	"settings.general.language": "Lingua",
	"settings.general.languageHint": "Pulsanti, etichette e messaggi. I contenuti della lezione seguono la lingua in cui scrivi.",
	"settings.general.autoUpdate": "Aggiornamenti automatici",
	"settings.general.autoUpdateHint": "Controlla gli aggiornamenti all'avvio e ogni 24 ore. Il controllo manuale resta sempre disponibile.",
};
