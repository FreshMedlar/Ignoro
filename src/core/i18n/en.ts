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

	// ─── question card / dock ─────────────────────────────────────────────
	"question.type.probe": "Probe",
	"question.type.recall": "Recall",
	"question.type.prediction": "Prediction",
	"question.type.check": "Check",
	"question.type.explain": "Explain",
	"question.type.question": "Question",
	"question.checkYourUnderstanding": "Check your understanding",
	"question.confidence": "Confidence",
	"question.confidenceAria": "Confidence — the probability your selected answer is correct",
	"question.confidenceTitle": "The probability your selected answer is correct — 50% is a coin flip. Adjust with ←/→.",
	"question.dontKnow": "I don't know",
	"question.yourAnswer": "Your answer",
	"question.yourThinking": "YOUR THINKING",
	"question.answerPlaceholder": "Type your answer…",
	"question.thinkingPlaceholder": "Why this answer? Whatever comes to mind.",
	"question.otherPlaceholder": "Type your own answer…",

	// ─── practice ─────────────────────────────────────────────────────────
	"practice.problem": "Problem",
	"practice.concluded": "Concluded",
	"practice.problemDismissed": "Problem dismissed.",
	"practice.modelSolution": "Model solution",
	"practice.yourThinking": "YOUR THINKING",
	"practice.thinkingPlaceholder": "Work here, think out loud.",
	"practice.submitThinking": "Submit thinking",
	"practice.submit": "Submit",
	"practice.submitHint": "↵ submits · ⇧↵ newline",
	"practice.compacting": "compacting session…",
	"practice.metadata.mode": "Mode",
	"practice.metadata.targets": "Targets",
	"practice.metadata.outcome": "Outcome",
	"practice.metadata.hintRung": "Hint rung",
	"practice.metadata.missClass": "Miss class",
	"practice.metadata.retest": "Retest",
	"practice.metadata.untagged": "untagged",
	"practice.metadata.none": "none",
	"practice.metadata.yes": "yes",
	"practice.metadata.no": "no",
	"practice.outcome.solved": "Solved",
	"practice.outcome.solvedWithHints": "Solved with hints",
	"practice.outcome.movedOn": "Moved on",
	"practice.outcome.surrendered": "Surrendered",
	"practice.outcome.dismissed": "Dismissed",

	// ─── answered card ────────────────────────────────────────────────────
	"answered.why": "Why",
	"answered.hideWhy": "Hide why",
	"answered.whyPrefix": "Why: ",
	"answered.theAnswer": "The answer: ",


	// ─── shared chrome ────────────────────────────────────────────────────
	"common.close": "Close",
	"common.zoomIn": "Zoom in",
	"common.zoomOut": "Zoom out",

	// ─── plan ─────────────────────────────────────────────────────────────
	"plan.diagram": "Plan diagram",
	"plan.openFull": "Open the full plan",
	"plan.fullPlan": "The full plan",
	"plan.title": "The plan",
	"plan.fit": "Fit plan to screen",

	// ─── media overlay ────────────────────────────────────────────────────
	"overlay.image": "Image",
	"overlay.diagram": "Diagram",
	"overlay.fitImage": "Fit image to view",
	"overlay.fitDiagram": "Fit diagram to view",
	"overlay.submittedImage": "Submitted image",

	// ─── activity dock ────────────────────────────────────────────────────
	"activity.pluginWorker": "Plugin worker",
	"activity.researcher": "Researcher",
	"activity.demoBuilder": "Demo builder",
	"activity.figureMaker": "Figure maker",
	"activity.subAgent": "Sub-agent",
	"activity.pdfReader": "PDF reader",
	"activity.extractionPhase": "Extraction — {phase}",
	"activity.needsModelSetup": "needs model setup",
	"activity.needsProviderKey": "needs a provider key",
	"activity.running": "running",
	"activity.totalCost": "Total running cost (inferred)",
	"activity.abortFailed": "Abort failed — try again",
	"activity.endProcess": "End this background process",
	"activity.cost": "Cost",
	"activity.context": "Context",
	"activity.model": "Model",
	"activity.steps": "Steps",
	"activity.stopping": "Stopping…",

	// ─── update banner ────────────────────────────────────────────────────
	"update.dismiss": "Dismiss update notification",
	"update.ready": "Ignoro {version} is ready",
	"update.restartToInstall": " — restart to finish installing.",
	"update.restart": "Restart",

	// ─── composer ─────────────────────────────────────────────────────────
	"composer.placeholder": "Ask, answer, or steer the lesson…",
	"composer.nextProblem": "Next problem",

	// ─── sidebar ──────────────────────────────────────────────────────────
	"nav.openSidebar": "Open sidebar",
	"nav.closeSidebar": "Close sidebar",
	"nav.home": "Home",
	"nav.settings": "Settings",
	"nav.renameSession": "Rename session",
	"nav.teaching": "Teaching",
	"nav.practice": "Practice",
	"nav.all": "All",
	"nav.searchSessions": "Search sessions",
	"nav.searchPlaceholder": "Search…",
	"nav.addFolder": "Add folder",
	"nav.noMatch": "No sessions match.",
	"nav.noSessions": "No sessions yet.",
	"nav.moveOutside": "Move outside folders",
	"nav.loading": "Loading…",
	"nav.dismiss": "Dismiss",
	"time.justNow": "just now",
	"time.minutesAgo": "{n}m ago",
	"time.hoursAgo": "{n}h ago",
	"time.daysAgo": "{n}d ago",
	"sidebar.compacting": "Compacting context · {ago}",
	"sidebar.waitingInput": "Waiting for input · {ago}",
	"sidebar.problemWaiting": "Problem waiting · {ago}",
	"sidebar.working": "Working…",
	"sidebar.folderDeleteFailed": "Could not delete the folder — network error.",

	// ─── chat header / session chrome ─────────────────────────────────────
	"chat.sessionTitle": "Session title",
	"chat.renameThisSession": "Rename this session",
	"chat.renameSession": "Rename session",
	"chat.newSession": "New session",
	"chat.newSessionHint": "The teacher will open by probing what you already know.",
	"chat.preparingPlan": "Preparing your plan…",
	"chat.openFullPlan": "Open the full plan",
	"chat.openSideConversation": "Open side conversation",
	"chat.askSideQuestion": "Ask a side question",
	"chat.aborted": "Operation aborted",
	"chat.answerOrDiscard": "Answer or discard the remaining question first.",
	"chat.compacting": "Compacting context",
	"chat.compactingBadge": "COMPACTING CONTEXT…",
	"chat.syncFailed": "Could not sync the saved session.",
	"chat.retrySync": "Retry syncing",
	"chat.preparingQuestion": "Preparing question…",
	"chat.questionUnavailable": "Question unavailable",
	"chat.dismissQuestion": "Dismiss question",
	"chat.you": "You",
	"chat.inputRequired": "Message text or images are required. Your input has been kept.",
	"chat.thinkingRequired": "Thinking text or images are required. Your input has been kept.",
	"chat.inactiveSession": "This session view is no longer active.",
	"chat.emptyComposerHint": "Ask anything, or press Enter for the next one.",
	// ─── home / new session ───────────────────────────────────────────────
	"home.learnPlaceholder": "What do you want to learn?",
	"home.practicePlaceholder": "What do you want to practice?",
	"home.startSession": "Start session",
	"session.new": "New session",
	"session.newPractice": "New practice session",
	"session.newPracticeHint": "Pick nodes from your knowledge graph, describe what you want to practice, or bring your own problem.",
	"session.newPracticeHint2": "The teacher will open by probing what you already know.",

	// ─── settings: general ────────────────────────────────────────────────
	"settings.general.title": "General",
	"settings.general.language": "Language",
	"settings.general.languageHint": "Buttons, labels and messages. Lesson content follows the language you write in.",
	"settings.general.autoUpdate": "Automatic updates",
	"settings.general.autoUpdateHint": "Check for updates at startup and every 24 hours. Manual checks always work.",
} as const;

/** Every translation key in the app. */
export type MessageKey = keyof typeof en;
