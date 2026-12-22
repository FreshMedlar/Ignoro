# i18n handoff — state and remaining work

The UI-language feature (English/Italian) is **MERGED**: `feat/i18n` went
into `main` as merge commit `ea2096de` (2026-12-04) and the branch was
deleted, local and remote. `main` is pushed; its tree is byte-identical to
the branch that was tested. Last full-suite run at the merge: **5572 tests,
5568 pass, 0 fail** (4 skipped).

Only ONE task remains: the owner's end-to-end click-through (§6). Read
`AGENTS.md` first — one rule of it governs this whole task: **never guess a
design/wording decision, ask the owner.**

## Where the work stands

Done, in order (all on `feat/i18n`, now on `main`):

1. `62a1fe50` — i18n core, `general.language` setting, first-run gate
2. `e3dda6fb` — learning surfaces + shell chrome
3. `4c9383ba` — dictionary batch: side-thread, chain, dictation, delete, artifacts
4. `484a0cbf` — chain table, stats bar, delete dialogs, artifact cards
5. `c1a5b125` — settings dialog shell
6. `748f2c63` — this handoff file
7. `031a0c34` — agent + appearance/graph sections, plugins, prompt row,
   cache menu, update rows, Claude Code status
8. `f6ce3183` — model / provider / font pickers
9. `535d3ee3` — ChatGPT connection dialog and row
10. `3696634f` — native subscription connections
11. `08642bdb` — keyboard section, theme cards, prompt segment dialog
12. `ee8e1c35` — API keys section (custom endpoint, budget pins, errors)
13. `571b9b71` — graph view (costs panel, display settings, search, chains
    button, empty state, context menu, detail card)
14. `6ef33a64` — setup dialog (stages, keys screen, pickers, errors; slot
    labels/arias reuse `settings.agent.*`, new `setup.slot*Roster` keys)
15. `d9588126` — the handoff's ask-first surfaces (dictation bar + error
    wiring, delete-node, abort-turn, model picker, folder filter, plugin
    chrome/view/pickers/question dock, file-path drop zone) **plus two
    owner-approved selector fixes** (below)
16. `8462eeb3` — the sweep's remaining findings (session Find bar, citation
    comments, source folder tree, attach button, submitted images, startup
    announcement, selection toolbar, reading field, notes import, dictation
    language, sidebar practice marker, markdown branch arrows, prompt
    preview, delete-source dialog)
17. `6feafb9b` — post-handoff owner round: `demo` opt-in default + its
    cost hint, "Risposta aperta" / "Open answer" rename (rulings below)

**Items 1–17 are complete.** The sweep grep
(`grep -rnE 'aria-label="[A-Z]|title="[A-Z]|placeholder="[A-Z]' components/ app/`)
is clean. Dictionaries hold **869 keys each**; `it.ts` is typed
`Record<MessageKey, string>`, so a missing/extra key is a typecheck failure.

## Owner rulings locked 2026-12-04 (post-handoff round)

- **`demo` is opt-in**: it is the one toggleable tool that burns credits per
  run, so `TOOL_DEFAULT_ENABLED` (`src/core/pending.ts`) pins it off and
  `applyToolDefaults` bakes that into `resolveSettings`. research/visual/pdf
  keep absent = enabled. The settings row reads the RAW record, so it asks
  `toolEnabledByDefault(id)` — a `?? true` there would render on while the
  resolver disabled the tool. No users existed yet, so nothing was migrated.
- **The demo row says so**: hint line "Alto consumo crediti" /
  "High credit usage" (`settings.agent.demoCostHint`), the muted
  SettingsRow hint, on the demo row only.
- **Renamed to "Risposta aperta" / "Open answer"**: the quizzing segmented
  control (`settings.agent.quizFree`, was "Richiamo libero" / "Free recall")
  and the recall question-type chip (`question.type.recall`, was "Richiamo"
  / "Recall"). The session markdown export (`src/core/session-markdown.ts`)
  still says "Recall"/"Recall check": that export is hardcoded English and
  not localized.

## Owner rulings locked this round (2026-12-05)

- **Formatters are not copy**: the graph view's `off` slider display, the
  cost panel's `in`/`out` token units, and the pipeline pills' `{run.phase}`
  stay untranslated (number-formatter family).
- **Keyed beyond the original list** (owner approved): the node context
  menu's `Delete` (reuses `del.delete`), the detail card's `Sessions` block,
  the `Chains` button, the graph search (reuses `chain.search*`), and every
  surface item 15/16 lists.
- **Locale-coupled selectors fixed** — behavior must never key off English
  copy: `globals.css` selects the plan SVG via `data-plan-svg` (was
  `svg[aria-label="Plan diagram"]`, broken under Italian), and the plugin
  knowledge picker focuses `input[data-testid="chain-table-search"]` (was
  `input[aria-label="Search nodes"]`).
- **Dictation errors**: known literals map to their `dict.*` keys at render
  via `dictationErrorText(error, locale)` (the keys existed unwired);
  unmapped `Error.message` passthroughs stay verbatim — same policy as the
  side thread's dictation title.
- **Plugin-authored content is still not localized** (plugin action labels,
  plugin UI text) — only Ignoro's own chrome around it is.

## Remaining work

### 6. End-to-end check (owner) — STILL OPEN

This is the only remaining item. Everything automated is green; nothing has
exercised Italian *rendering*, so longer-string layout breakage and any
missed literal would still be unseen.

`npm run dev` → Settings → General → Italiano, then click through: home,
new session, lesson (question dock, plan, practice), side thread, artifacts,
chain table, stats popover, delete dialogs, every settings section, the
setup dialog (fresh `data/`), the graph view (search, display-settings
panel, cost panel, node card, folder filter), and the first-run gate (an OS
locale `it*` preselects Italian).

### 7. Merge — DONE (2026-12-04)

Merged into `main` as `ea2096de` (`--no-ff`, the repo's house style), pushed,
and `feat/i18n` deleted local + remote. Its tip `6feafb9b` stays reachable in
`main`'s history, so `git branch feat/i18n 6feafb9b` restores it. The owner's
standing rule still holds for future branches: **do not merge or push
unprompted.**

## Conventions (established — keep them)

- Source of truth: `src/core/i18n/en.ts` (`as const`); `it.ts` is typed
  `Record<MessageKey, string>`, so a missing/extra key is a typecheck
  failure. Add keys to both files, **same order**, appended at the end
  (the last block is `delSource.*`).
- Keys are flat and surface-prefixed (`question.*`, `settings.agent.*`,
  `graph.*`, `setup.*`). Values may carry `{placeholder}` slots. Markup and
  punctuation never belong in a value: split the sentence and keep the
  `<code>`/link/period in JSX (`install2a` / `install2b` / `install2c`).
- Components: `const t = useT()` from `@/components/i18n`, or
  `const { locale, t } = useLocale()` when the locale is also needed.
  Hooks must be called unconditionally at the top of the component (before
  any early return).
- **In JSX, interpolations must be wrapped: `label={t("key")}`** — bare
  `label="t(…)"` breaks the build.
- `@/src/core` re-exports `translate`, `DEFAULT_LOCALE`, `type Locale`,
  `type MessageKey`, `type Translator`.
- Module-level label maps hold `MessageKey`s, not copy: `SLOT_META`,
  `COLOR_LABELS`, `CATALOG_REFRESH_MESSAGES`, the cache menu's `OPTIONS`,
  the keyboard section's `SCOPES`, abort-turn's `COPY`.
- Strings that travel through state as text map back to keys at render
  (`dictationErrorText`, the `MessageKey | null` notice states in
  file-path-drop-zone / attach-files-button); unknown/dynamic strings
  render verbatim.
- Exported pure helpers take `locale: Locale = DEFAULT_LOCALE` so their
  English-pinned tests stay green: `sectionedSegments`,
  `composeWorkerRequestConcurrency`, `transcriptWidthLabel`,
  `cacheRetentionLabel`, `updateStatusText`, `claudeCodeStatusLabel`,
  `keyStatusLine`, `chatGPTNotice`, `subscriptionNotice`,
  `subscriptionDisconnectCopy`, `replyError`, `dictationErrorText`.
- Exported English constants stay as provider-less defaults
  (`CHATGPT_NOTICE`, `DICTATION_KEYLESS`, `BROWSER_NOTICE`,
  `EXTRACTION_RETRY_LINE`, `PLUGIN_TRUST_WARNING`, …); the JSX renders the
  key instead.
- **Never select styled/queried elements by English aria-label** — use a
  `data-*` attribute or `data-testid` (the two selector fixes above).
- Scope: **web-app UI text only**. Not localized (owner decision): plugin
  content/menus, Electron menus, server error text, agent prompts, model
  and provider names, theme names, `promptSegmentName`'s path-derived
  titles, the keymap registry's action labels (`src/core/keyboard.ts`),
  number/unit formatters (`k`/`M`/`m`/`h`/`d`, `off`, `in`/`out`, run
  phases). Lesson/agent prose follows the learner's written language by
  design.

## How a batch was done (recipe)

1. Read the target file in full (or in slices, but every edited region).
2. Append a key block to `en.ts` **and** `it.ts` (tab-indented
   `\t"key": "value",` lines, inserted after the previous batch's last key).
3. Apply the component edits with a small Python script that asserts each
   replacement happens exactly once, so a silent miss is impossible:

```python
import pathlib, sys

def apply_pair(text, old, new):
    """Exact replace when unique; otherwise match by stripped lines and keep
    the file's own indentation (the repo uses tabs)."""
    if text.count(old) == 1:
        return text.replace(old, new), 1
    old_lines, new_lines, lines = old.split("\n"), new.split("\n"), text.split("\n")
    hits = [i for i in range(len(lines) - len(old_lines) + 1)
            if all(a.strip() == b.strip() for a, b in zip(lines[i:i + len(old_lines)], old_lines))]
    if len(hits) != 1:
        return text, len(hits)
    i = hits[0]
    base_old = len(old_lines[0]) - len(old_lines[0].lstrip())
    base_new = len(new_lines[0]) - len(new_lines[0].lstrip())
    delta = (len(lines[i]) - len(lines[i].lstrip())) - base_old
    out = []
    for nl in new_lines:
        if not nl.strip():
            out.append(nl); continue
        cur = len(nl) - len(nl.lstrip())
        out.append("\t" * max(0, cur + delta) + nl.lstrip())
    lines[i:i + len(old_lines)] = out
    return "\n".join(lines), 1

path = pathlib.Path("components/<file>.tsx")
s = path.read_text()
bad = 0
for old, new in PAIRS:                 # long lists live in a block file:
    s, n = apply_pair(s, old, new)     # <<<OLD / ===NEW / >>>END sections avoid
    if n != 1:                         # all quoting problems
        print(f"FAIL ({n}x): {old.splitlines()[0].strip()[:70]}"); bad += 1
if bad:
    sys.exit(1)                        # write NOTHING unless every pair landed
path.write_text(s)
```

4. `npx tsc --noEmit`, `npx eslint <files>`, then the targeted tests for the
   touched surface, e.g.
   `NODE_ENV=test npx tsx --test tests/<file>.test.tsx`.
5. One full suite before the commit (see below), then a small commit with
   the trailer.

## Pitfalls hit this session (all fixed, don't repeat)

- A component that picked its button `variant` by comparing the visible
  label to `"Connect"` broke once the label translated: pass
  `actionVariant` explicitly (`chatgpt-connection`, `subscription-connections`).
- Identical strings in two places (`Custom endpoint`, `Paste key…`, the
  three `replyError(value)` call sites, `Reset`, both `Pick a model…`
  sites, both `setError("Could not reach the server…")` sites) make a pair
  ambiguous: include a neighbouring unique line, replace the whole line
  set, or — when BOTH sites need the same key — replace all occurrences
  deliberately.
- Numbers and units inside a value: `keyStatusLine` keeps `{chars}` as the
  bare number; only the wrapper text is translated.
- `npm test | tail` **hides the exit code** — the suite "passed" while a
  test was red. Use:
  ```
  npm test > /tmp/fulltest.log 2>&1; echo EXIT:$?
  grep -E "^EXIT:|^ℹ (tests|pass|fail)" /tmp/fulltest.log
  ```
  Baseline: `tests 5572 / pass 5568 / fail 0`.
- `tsx --test` is memory-hungry: a mid-run OOM kill once truncated the log
  with no summary. Run it as a background process and read the log.
- Never edit source files while a full suite is running — `tsx` imports
  test targets lazily, so mid-run edits corrupt the run.
- Some files are 2-space indented (`ai-elements/message.tsx`): the
  indent-repairing script above assumes tabs — use plain unique replaces
  there.
- Hook insertion anchors: several components early-return after their
  hooks (`SourceFolderTree`, `SubmittedImages`, `PluginGraphActions`) —
  insert `useT()` BEFORE the early return, and give the pairing script an
  anchor unique enough to land in the right component.

## Verify after every batch

```
npx tsc --noEmit
npx eslint <files touched>
NODE_ENV=test npx tsx --test <targeted test files>
npm test > /tmp/fulltest.log 2>&1; echo EXIT:$?     # once, before committing
```

Commit style: small feature commits; message trailer
`Generated by Mistral Vibe.` + `Co-Authored-By: Mistral Vibe <vibe@mistral.ai>`.

Release checklist reminder (human-only steps in `AGENTS.md`): bump version →
`release: prepare <version>` commit → push tag `v<version>` → CI builds the
draft release → human reviews/publishes and test-installs.

## After the upstream merge (2026-12-07): new English-only surfaces

The merge of upstream `main` (65 commits, up to `e672f28e`) brought UI that
never existed when the i18n wave ran. It is now split in two by an owner
ruling:

**Translated.** The dictation block and the chat lines the merge
added now use keys — `settings.dictation.*`, `dictLang.label` /
`dictLang.hintLabel` / `dictLang.hintBatch` / `dictLang.hintCustom`, and
`chat.plan` / `chat.closePlan` / `chat.evaluating` / `chat.evaluatingBadge` /
`chat.thinking` / `chat.thinkingBadge` / `chat.retrying` / `chat.wentWrong`.
The Core-plugins empty state reuses the existing `settings.plugins.emptyCore`.

**Deliberately English (owner ruling, same date).** The whole community-plugin
surface stays untranslated because it is hidden in the shipped app:
`STANDARD_USER_SETTINGS = true` (`src/core/settings.ts`) puts Settings in
standard mode, which drops the Providers and Community-plugins nav entries, so
`components/settings/community-plugin-browser.tsx` and the community half of
`components/settings/plugins-section.tsx` (restricted mode, catalog, trust
warning, install/refresh help, installed-plugins folder actions) are
unreachable. Unhiding them means translating them first — the strings are all
still literals in those two files.

**Residual English inside the dictation block**, left alone on purpose (not in
the owner's approved list): the engine-menu placeholders ("Loading…", "Engine
not confirmed", "Choose an engine"), the Parakeet status hints ("Downloading
… of …", "Ready · …"), the "Cancel"/"Remove"/"Save" buttons, and the
client-authored error lines ("Could not check speech model", "Could not change
speech model", "Could not check/save transcription server key", "Enter an
HTTP(S) API base URL and model name"). Note the dictation block itself sits
behind the hidden Providers section today, so none of it is on screen until
that section returns.

Rule of thumb for this wave: add keys to BOTH dictionaries, same order, and
use `useT()`; never translate the server's own error strings. `tests/i18n.test.ts`
fails if a locale invents a `{slot}` the English catalog never fills.

## Italian review pass (2026-12-11) — owner rulings

A full read of all 906 key pairs plus mechanical checks (key parity, key order,
`{slot}` sets) found no structural defect: both dictionaries hold the same 906
keys in the same order. Wording was corrected in `src/core/i18n/it.ts` only;
**no English value changed**, so English-pinned tests are unaffected.

Owner rulings from this pass — keep them:

- **"teacher" is `tutor` in Italian, never `insegnante`.** Applies to
  `chat.newSessionHint`, `session.newPracticeHint2`, `abort.questionLine` and
  the prompt-segment label `settings.agent.promptTeacher`.
- **`Off`/`On` stay English.** Italian "spento"/"acceso" reads unnatural for a
  control, so `graph.depthOff` is `Off` and both appearance hints read
  `Off = …` (`graphExtractionHint`, `graphRenderingHint`). This is the same
  family as the locked number/unit formatters: a bare control state is not
  copy. Ordinary Italian sentences may still say "disattivato".
- **Typographic apostrophe `’` in Italian values, everywhere.** It was mixed
  (67 keys with `'`, 15 with `’`); the file is now uniform. `en.ts` was not
  touched.
- **The count stays even when it is 1**: `delSource.sessionOne` is
  "Elimina anche la {n} sessione selezionata", mirroring `sessionsMany`.
  Convention still allows dropping a slot, but not here.
- **"Creatore di visual" stays** (`setup.slotVisionRoster`): the hybrid was
  considered and kept, even though "Figure maker" is "Costruttore di figure".
- **`Sondatore` stays** for "prober" (`settings.agent.promptProber`,
  `art.proberRetried`, `setup.slotStrongRoster`) — it mirrors `Sonda`.

Other wording fixed in the same pass (no decision needed, kept for the record):
`graph.loadFailed` said "grafo" where every other graph string says "mappa";
`practice.metadata.retest` was an infinitive in a noun field list; focus rings
were "anelli di attivazione"; `graph.arrowheadSize` was bare "punte"; the cache
hint and hit-rate line drifted from "cache hit".

Verification: key parity/order/`{slot}` sets re-checked after the edits (906
keys, identical order, no mismatches). `npm test` / `npm run typecheck` could
not run in this environment — `node_modules/` is empty and the shell has Node
20 against the required 26 — so the `tests/i18n.test.ts` run and the rendered
Italian click-through (§6 above) are both still outstanding.

## Italian review pass, second round (2026-12-11) — owner's own edits

The owner edited `docs/i18n-review.md` (the generated side-by-side sheet, now
deleted) and its changed rows were applied. Structural checks after the edits:
906 keys each, identical order, `{slot}` sets match, no straight apostrophes.

Rulings that must now hold:

- **The lesson plan is `percorso`** (owner, final — after one reversal the same
  day; do not re-open). `plan.title` "Il percorso", `plan.diagram` "Mappa del
  percorso", `plan.fullPlan` "Il percorso completo", `plan.openFull` "Apri il
  percorso completo", `plan.fit` "Adatta il percorso allo schermo", and the
  four `chat.*` keys so the chip and the panel agree: `chat.plan` "Percorso", `chat.closePlan` "Chiudi il
  percorso", `chat.openFullPlan` "Apri il percorso completo",
  `chat.preparingPlan` "Preparazione del percorso…". Note the accepted
  collision: `percorso` is also the file-path word (`settings.agent.folderError`,
  the `dropZone.*` family — "percorso di file", "percorso assoluto").
- **`overlay.diagram` stays "Schema"** (it was briefly caught by the rename and
  put back). That overlay is `MermaidOverlay`, mounted only for a Mermaid chart
  from lesson markdown and for a figure card's SVG — it never shows the plan,
  and the moving knowledge map (`graph.*`, "mappa") has its own labels. It
  agrees with `overlay.fitDiagram` ("Adatta lo schema allo schermo") and
  `md.expandDiagram`/"md.copyDiagram" ("Espandi lo schema", "Copia il sorgente
  dello schema"). So the app has three distinct words on purpose: `percorso`
  = the plan, `schema` = a rendered diagram, `mappa` = the knowledge graph.
- **Confidence is "Sicurezza"**, not "Quanto sei sicuro"
  (`question.confidence`, `question.confidenceAria`).
- **`question.otherPlaceholder` is "Scrivi la tua risposta…"** (was "…la tua
  opzione…").
- **`firstRun.body` is shorter in BOTH languages**: "You can change it later in
  Settings → General." / "Puoi cambiarla quando vuoi in Impostazioni →
  Generali." — the sentence about buttons, labels and messages is gone. This is
  the only English value this pass touched.
- `practice.compacting` is now "comprimendo sessione…" and `sidebar.compacting`
  dropped the article: "Compattazione contesto · {ago}". The gerund reads oddly
  to a native ear ("compressione della sessione…" is the plain form); flagged,
  owner's call, applied as written.

`npm test` / `npm run typecheck` remain unrunnable here (`node_modules/` empty,
shell Node 20 vs the required 26), so `tests/i18n.test.ts` and the rendered
click-through (§6) are still outstanding.

## After the upstream 0.9.3 merge (2026-12-22): open i18n work

The 0.9.0–0.9.3 merge (`0.9.3-ignoro.1`) brought another wave of English-only
UI. Keys were added to **both** dictionaries, appended at the end and in the
same order, for what had to be translated to keep the build honest:
`submitted.openLabelAria`, `art.statusUnavailable`, `art.openDemoAria`,
`art.widenWindow`, `answered.answerLabel`, `settings.keyboard.scopeRightPanel`,
`picker.noProviderFooter`, `pluginChrome.unavailable`,
`settings.modelMenu.refresh`, `settings.modelMenu.refreshAria`.

**Owed, in priority order:**

1. **Files taken wholesale from upstream still carry English literals where a
   key already exists** — `side-thread`, `plan-block`, `session-overlay`,
   `chat`, `graph-view`. The mechanical pass is: map an `en.ts` value back to its
   key, replace the literal with `t("key")`, and re-add `const t = useT()` to
   each component that lost it. Verify with `npm test` — several suites pin
   English strings, so a wrong key shows up as a red assertion, not a silent
   change.
2. **New upstream surfaces that are still English on purpose**, pending an owner
   ruling on whether they ship at all: the Session Notes plugin (opt-in,
   disabled), `query_sessions` (off by default) and the DeepSeek Search
   provider. Plugin content and menus are out of scope per `AGENTS.md`.
3. **Unchanged from before:** the Italian click-through (§6) is still the one
   task that needs the owner in front of the app.

`docs/i18n-todo.md` remains the conventions file: keys in both dictionaries,
same order, appended at the end; `useT()` in components; never key behavior off
English copy; `tests/i18n.test.ts` enforces the `{slot}` direction.
