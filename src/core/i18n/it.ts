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

	// ─── question card / dock ─────────────────────────────────────────────
	"question.type.probe": "Sonda",
	"question.type.recall": "Richiamo",
	"question.type.prediction": "Previsione",
	"question.type.check": "Verifica",
	"question.type.explain": "Spiegazione",
	"question.type.question": "Domanda",
	"question.checkYourUnderstanding": "Verifica la tua comprensione",
	"question.confidence": "Quanto sei sicuro",
	"question.confidenceAria": "Quanto sei sicuro — la probabilità che la risposta scelta sia corretta",
	"question.confidenceTitle": "La probabilità che la risposta scelta sia corretta — 50% è un lancio di moneta. Regola con ←/→.",
	"question.dontKnow": "Non lo so",
	"question.yourAnswer": "La tua risposta",
	"question.yourThinking": "IL TUO RAGIONAMENTO",
	"question.answerPlaceholder": "Scrivi la tua risposta…",
	"question.thinkingPlaceholder": "Perché questa risposta? Scrivi quello che ti viene in mente.",
	"question.otherPlaceholder": "Scrivi la tua opzione…",

	// ─── practice ─────────────────────────────────────────────────────────
	"practice.problem": "Problema",
	"practice.concluded": "Concluso",
	"practice.problemDismissed": "Problema scartato.",
	"practice.modelSolution": "Soluzione modello",
	"practice.yourThinking": "IL TUO RAGIONAMENTO",
	"practice.thinkingPlaceholder": "Scrivi qui il tuo ragionamento.",
	"practice.submitThinking": "Invia il ragionamento",
	"practice.submit": "Invia",
	"practice.submitHint": "↵ invia · ⇧↵ a capo",
	"practice.compacting": "compattazione della sessione…",
	"practice.metadata.mode": "Modalità",
	"practice.metadata.targets": "Obiettivi",
	"practice.metadata.outcome": "Esito",
	"practice.metadata.hintRung": "Livello di aiuto",
	"practice.metadata.missClass": "Tipo di errore",
	"practice.metadata.retest": "Riprovare",
	"practice.metadata.untagged": "senza etichetta",
	"practice.metadata.none": "nessuno",
	"practice.metadata.yes": "sì",
	"practice.metadata.no": "no",
	"practice.outcome.solved": "Risolto",
	"practice.outcome.solvedWithHints": "Risolto con aiuti",
	"practice.outcome.movedOn": "Passato oltre",
	"practice.outcome.surrendered": "Abbandonato",
	"practice.outcome.dismissed": "Scartato",

	// ─── answered card ────────────────────────────────────────────────────
	"answered.why": "Perché",
	"answered.hideWhy": "Nascondi il perché",
	"answered.whyPrefix": "Perché: ",
	"answered.theAnswer": "La risposta: ",


	// ─── shared chrome ────────────────────────────────────────────────────
	"common.close": "Chiudi",
	"common.zoomIn": "Ingrandisci",
	"common.zoomOut": "Riduci",

	// ─── plan ─────────────────────────────────────────────────────────────
	"plan.diagram": "Mappa del piano",
	"plan.openFull": "Apri il piano completo",
	"plan.fullPlan": "Il piano completo",
	"plan.title": "Il piano",
	"plan.fit": "Adatta il piano allo schermo",

	// ─── media overlay ────────────────────────────────────────────────────
	"overlay.image": "Immagine",
	"overlay.diagram": "Schema",
	"overlay.fitImage": "Adatta l’immagine allo schermo",
	"overlay.fitDiagram": "Adatta lo schema allo schermo",
	"overlay.submittedImage": "Immagine inviata",

	// ─── activity dock ────────────────────────────────────────────────────
	"activity.pluginWorker": "Worker del plugin",
	"activity.researcher": "Ricercatore",
	"activity.demoBuilder": "Costruttore di demo",
	"activity.figureMaker": "Costruttore di figure",
	"activity.subAgent": "Sub-agente",
	"activity.extractionPhase": "Estrazione — {phase}",
	"activity.needsModelSetup": "richiede la configurazione dei modelli",
	"activity.needsProviderKey": "richiede una chiave del provider",
	"activity.running": "in corso",
	"activity.pdfReader": "Lettore PDF",
	"activity.totalCost": "Costo totale in corso (stimato)",
	"activity.abortFailed": "Interruzione non riuscita — riprova",
	"activity.endProcess": "Termina questo processo in background",
	"activity.cost": "Costo",
	"activity.context": "Contesto",
	"activity.model": "Modello",
	"activity.steps": "Passi",
	"activity.stopping": "Interruzione…",

	// ─── update banner ────────────────────────────────────────────────────
	"update.dismiss": "Chiudi la notifica di aggiornamento",
	"update.ready": "Ignoro {version} è pronto",
	"update.restartToInstall": " — riavvia per completare l’installazione.",
	"update.restart": "Riavvia",

	// ─── composer ─────────────────────────────────────────────────────────
	"composer.placeholder": "Chiedi, rispondi o guida la lezione…",
	"composer.nextProblem": "Prossimo problema",

	// ─── sidebar ──────────────────────────────────────────────────────────
	"nav.openSidebar": "Apri la barra laterale",
	"nav.closeSidebar": "Chiudi la barra laterale",
	"nav.home": "Home",
	"nav.settings": "Impostazioni",
	"nav.renameSession": "Rinomina la sessione",
	"nav.teaching": "Lezioni",
	"nav.practice": "Pratica",
	"nav.all": "Tutte",
	"nav.searchSessions": "Cerca nelle sessioni",
	"nav.searchPlaceholder": "Cerca…",
	"nav.addFolder": "Nuova cartella",
	"nav.noMatch": "Nessuna sessione corrisponde.",
	"nav.noSessions": "Nessuna sessione.",
	"nav.moveOutside": "Sposta fuori dalle cartelle",
	"nav.loading": "Caricamento…",
	"nav.dismiss": "Ignora",
	"time.justNow": "proprio ora",
	"time.minutesAgo": "{n}m fa",
	"time.hoursAgo": "{n}h fa",
	"time.daysAgo": "{n}g fa",
	"sidebar.compacting": "Compattazione del contesto · {ago}",
	"sidebar.waitingInput": "In attesa di risposta · {ago}",
	"sidebar.problemWaiting": "Problema in attesa · {ago}",
	"sidebar.working": "Al lavoro…",
	"sidebar.folderDeleteFailed": "Impossibile eliminare la cartella — errore di rete.",

	// ─── chat header / session chrome ─────────────────────────────────────
	"chat.sessionTitle": "Titolo della sessione",
	"chat.renameThisSession": "Rinomina questa sessione",
	"chat.renameSession": "Rinomina la sessione",
	"chat.newSession": "Nuova sessione",
	"chat.newSessionHint": "L’insegnante partirà sondando ciò che sai già.",
	"chat.preparingPlan": "Preparazione del piano…",
	"chat.openFullPlan": "Apri il piano completo",
	"chat.openSideConversation": "Apri la conversazione laterale",
	"chat.askSideQuestion": "Fai una domanda laterale",
	"chat.aborted": "Operazione annullata",
	"chat.answerOrDiscard": "Rispondi o scarta la domanda rimasta prima di continuare.",
	"chat.compacting": "Compattazione del contesto",
	"chat.compactingBadge": "COMPATTAZIONE DEL CONTESTO…",
	"chat.syncFailed": "Impossibile sincronizzare la sessione salvata.",
	"chat.retrySync": "Riprova la sincronizzazione",
	"chat.preparingQuestion": "Preparazione della domanda…",
	"chat.questionUnavailable": "Domanda non disponibile",
	"chat.dismissQuestion": "Scarta la domanda",
	"chat.you": "Tu",
	"chat.inputRequired": "Servono testo o immagini. Il tuo input è stato conservato.",
	"chat.thinkingRequired": "Servono testo o immagini nel ragionamento. Il tuo input è stato conservato.",
	"chat.inactiveSession": "Questa vista della sessione non è più attiva.",
	"chat.emptyComposerHint": "Scrivi pure, o premi Invio per la successiva.",
	// ─── home / new session ───────────────────────────────────────────────
	"home.learnPlaceholder": "Cosa vuoi imparare?",
	"home.practicePlaceholder": "Cosa vuoi esercitare?",
	"home.startSession": "Inizia la sessione",
	"session.new": "Nuova sessione",
	"session.newPractice": "Nuova sessione di pratica",
	"session.newPracticeHint": "Scegli i nodi dalla tua mappa della conoscenza, descrivi cosa vuoi esercitare o porta un tuo problema.",
	"session.newPracticeHint2": "L’insegnante partirà sondando ciò che sai già.",

	// ─── settings: general ────────────────────────────────────────────────
	"settings.general.title": "Generali",
	"settings.general.language": "Lingua",
	"settings.general.languageHint": "Pulsanti, etichette e messaggi. I contenuti della lezione seguono la lingua in cui scrivi.",
	"settings.general.autoUpdate": "Aggiornamenti automatici",
	"settings.general.autoUpdateHint": "Controlla gli aggiornamenti all'avvio e ogni 24 ore. Il controllo manuale resta sempre disponibile.",
};
