"use client";
/**
 * THE FIRST-RUN LANGUAGE GATE (localization wave).
 *
 * Shown once, before anything else, when no settings record exists yet
 * (src/server/app-boot.ts `firstRun`). A learner cannot be expected to find
 * Settings in a language they do not read, so the choice comes before the
 * app does: the dialog's own copy follows the OS locale, both options are
 * labelled in their own language (endonyms — "English", "Italiano"), and
 * picking one writes `general.language` and hands the language to the
 * LocaleProvider for the live switch.
 *
 * Dismissing (Escape/backdrop) accepts the preselection: the write happens
 * either way, so the gate never nags twice. Failure keeps the gate open with
 * an inline message — the choice is retryable, nothing is lost.
 */

import { useCallback, useState } from "react";
import { HostDialog } from "@/components/host-dialog";
import { useLocale } from "@/components/i18n";
import { notifySettingsSaved } from "@/components/settings-signal";
import { DEFAULT_LOCALE, LOCALES, translate, type Locale, type MessageKey } from "@/src/core";

/** The OS/browser language mapped onto a supported locale (it → it, else
 *  English). Pure: exported for the preset test. */
export function preferredLocale(languages: readonly string[]): Locale {
	for (const tag of languages) {
		if (typeof tag === "string" && tag.toLowerCase().startsWith("it")) return "it";
	}
	return DEFAULT_LOCALE;
}

/** The learner's OS preference, in the browser's order of preference. */
function osLanguages(): readonly string[] {
	if (typeof navigator === "undefined") return [];
	const list = navigator.languages;
	return list && list.length > 0 ? list : [navigator.language];
}

export function LanguageGate() {
	const { setLocale } = useLocale();
	const [preset] = useState<Locale>(() => preferredLocale(osLanguages()));
	// The dialog's own copy previews the hovered/pressed choice, starting at
	// the OS guess; the WRITE only happens on a real choice or dismissal.
	const [preview, setPreview] = useState<Locale>(preset);
	const [saving, setSaving] = useState(false);
	const [failed, setFailed] = useState(false);
	// The record now exists, so a reload would not show the gate again; this
	// state does the same for the session that is already running.
	const [chosen, setChosen] = useState(false);

	const choose = useCallback(
		async (language: Locale) => {
			setPreview(language);
			setSaving(true);
			setFailed(false);
			try {
				const response = await fetch("/api/settings/general", {
					method: "PUT",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ language }),
				});
				if (!response.ok) throw new Error(`status ${response.status}`);
			} catch {
				setSaving(false);
				setFailed(true);
				return;
			}
			notifySettingsSaved("general");
			setSaving(false);
			setChosen(true);
			setLocale(language);
		},
		[setLocale],
	);

	const tr = (key: MessageKey) => translate(preview, key);

	if (chosen) return null;

	return (
		<HostDialog
			open
			// Dismissal is a choice, not a skip: it accepts the OS guess.
			onClose={() => { void choose(preview); return "closed"; }}
			aria-label={tr("firstRun.title")}
			backdropProps={{
				className: "fixed inset-0 z-50 flex items-center justify-center bg-background/90",
				"data-testid": "language-gate-backdrop",
			}}
			frame={
				<div
					data-testid="language-gate"
					className="settings-dialog-pop flex w-[420px] max-w-[90vw] flex-col gap-4 rounded-md border border-border bg-card p-6 shadow-xl"
					onClick={(event) => event.stopPropagation()}
				/>
			}
		>
			<h2 className="font-title text-2xl tracking-tight">{tr("firstRun.title")}</h2>
			<p className="text-sm text-muted-foreground">{tr("firstRun.body")}</p>
			<div className="flex flex-col gap-2">
				{LOCALES.map(({ code, label }) => (
					<button
						key={code}
						type="button"
						data-testid={`language-gate-${code}`}
						disabled={saving}
						onClick={() => void choose(code)}
						onPointerEnter={() => setPreview(code)}
						onFocus={() => setPreview(code)}
						className={`flex h-9 items-center justify-between rounded-sm border px-3 font-ui text-sm transition-colors disabled:cursor-not-allowed ${
							code === preset
								? "border-muted-foreground/50 bg-background text-foreground"
								: "border-border bg-background text-muted-foreground hover:text-foreground"
						}`}
					>
						<span>{label}</span>
						{code === preset && <span className="text-xs text-muted-foreground">↵</span>}
					</button>
				))}
			</div>
			{failed && (
				<p role="alert" className="text-xs text-muted-foreground" data-testid="language-gate-error">
					{preview === "it" ? "Salvataggio non riuscito. Riprova." : "Couldn’t save. Try again."}
				</p>
			)}
		</HostDialog>
	);
}
