# i18n handoff — state and remaining work

The UI-language feature (English/Italian) lives on branch `feat/i18n`.
Working tree clean at `ee8e1c35`; last full-suite run **5570 tests, 5566
pass, 0 fail** (4 skipped). Read `AGENTS.md` first — one rule of it governs
this whole task: **never guess a design/wording decision, ask the owner.**

## Where the work stands

Done, in order (all on `feat/i18n`):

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

**Item 1 ("settings section bodies") is complete.** Every settings file that
held copy now renders through the translator. Dictionaries hold **691 keys
each, 394 of them `settings.*`**.

## Remaining work

### 2. `components/graph-view.tsx` (1748 lines, ~80 strings)

The graph render panel plus the view's own chrome. Strings seen by a scan
(re-scan before editing — the file also hosts a chat/list surface whose
strings may already be keyed):

- `Graph costs — click for details` (aria), stage rows `Extraction`, `Audit`, …
- panel heading `Graph display settings`
- sliders/rows: `Node size`, `Edge width`, `Arrowhead size`, `Label size`,
  `Labels until zoom`, `Dilation`, `Blur`, `Edge alpha`, `Cluster label
  size`, `Node repulsion`, `Edge attraction`, `Edge length`, `Central pull`,
  `Cluster pull`, `Friction`, `Depth strength`, `Depth spacing`,
  `Base ring radius`
- `Background colors`, `Bitmap resolution`, `Cluster labels` (group text)
- depth mode select: `Off`, `Vertical (up)`, `Radial (outward)`
- search: `Search nodes` (label + aria), `Search nodes…` (placeholder),
  `No matching nodes.` (note), `Every reasoning chain` (Hint label)
- empty state: `Start a session to begin learning.`
- `display={`-${…}`}` and `k`/`M`/`m`/`h`/`d` number formatters are NOT copy —
  leave them.

### 3. `components/setup-dialog.tsx` (693 lines, ~44 strings)

- `SLOT_META` (labels `Strong`/`Cheap`/`Vision` + rosters) — **reuse the
  existing `settings.agent.slot*` keys**, they are the same words as the
  Agent section's.
- `Provider` (aria), `Paste key…`, `{label} key` (aria)
- `Saving…` / `Save key`, `Saving…` / `Save models`
- `Opening browser…` / `Continue in browser`
- `Sign in to Ignoro` / `Set up your models` (stage titles)
- `Close` (Hint label), `Close setup` (aria)
- `Pick a model…`, `{slot} model` / `{slot} thinking` (arias; reuse
  `settings.agent.slotModelAria` / `slotThinkingAria`)
- vision-menu footer `No image-capable models. Add a provider key with access
  to a vision model.` (truncated in the scan — read the line)
- errors: `Save failed ({status})`, `Save failed. Check your connection and
  try again.`, `Save failed: {error}`, `Could not start browser sign-in. Try
  again.`, `Could not start browser sign-in.`

### 4. Sweep audit (after 2 and 3)

```
grep -rnE 'aria-label="[A-Z]|title="[A-Z]|placeholder="[A-Z]' components/ app/
```
Per hit: learner-visible → key it; chrome-internal (test ids, mode strings,
CSS) → leave. Known remaining surface outside Settings: `components/dictation.tsx`,
`delete-node-dialog.tsx`, `abort-turn-dialog.tsx`, `model-picker.tsx`,
`graph-folder-filter.tsx`, `tree-presentation.tsx`, `plugin-*.tsx`,
`file-path-drop-zone.tsx` — these were outside the handoff's original list;
ask the owner before keying them.

### 5. Tests that pin English copy

Defaults kept almost every test green. One real defect was caught this way:
`keyStatusLine` renders `…ca10 · 73 · env` — the count is a bare number, not
`73 chars`. Run the suite, and if a test fails, fix the code, not the test.

### 6. End-to-end check (owner)

`npm run dev` → Settings → General → Italiano, then click through: home, new
session, lesson (question dock, plan, practice), side thread, artifacts,
chain table, stats popover, delete dialogs, every settings section, and the
first-run gate (clear `data/`; an OS locale `it*` preselects Italian).

### 7. Merge

Merging `feat/i18n` into `main` is the owner's decision — **do not merge
unprompted**, do not push.

## Conventions (established — keep them)

- Source of truth: `src/core/i18n/en.ts` (`as const`); `it.ts` is typed
  `Record<MessageKey, string>`, so a missing/extra key is a typecheck
  failure. Add keys to both files, **same order**, appended at the end
  (the last block is `settings.keys.*`).
- Keys are flat and surface-prefixed (`question.*`, `settings.agent.*`,
  `settings.keys.*`). Values may carry `{placeholder}` slots. Markup and
  punctuation never belong in a value: split the sentence and keep the
  `<code>`/link/period in JSX (`install2a` / `install2b` / `install2c`).
- Components: `const t = useT()` from `@/components/i18n`, or
  `const { locale, t } = useLocale()` when the locale is also needed.
  Hooks must be called unconditionally at the top of the component.
- **In JSX, interpolations must be wrapped: `label={t("key")}`** — bare
  `label="t(…)"` breaks the build.
- `@/src/core` re-exports `translate`, `DEFAULT_LOCALE`, `type Locale`,
  `type MessageKey`, `type Translator`.
- Module-level label maps hold `MessageKey`s, not copy: `SLOT_META`,
  `COLOR_LABELS`, `CATALOG_REFRESH_MESSAGES`, the cache menu's `OPTIONS`,
  the keyboard section's `SCOPES`.
- Exported pure helpers take `locale: Locale = DEFAULT_LOCALE` so their
  English-pinned tests stay green: `sectionedSegments`,
  `composeWorkerRequestConcurrency`, `transcriptWidthLabel`,
  `cacheRetentionLabel`, `updateStatusText`, `claudeCodeStatusLabel`,
  `keyStatusLine`, `chatGPTNotice`, `subscriptionNotice`,
  `subscriptionDisconnectCopy`, `replyError`.
- Exported English constants stay as provider-less defaults
  (`CHATGPT_NOTICE`, `CHATGPT_DISCONNECT_COPY`, `CHATGPT_BACKGROUND_HINT`,
  `COPILOT_POLICY_NOTICE`, `SUBSCRIPTION_BACKGROUND_HINT`,
  `MANUAL_UPDATE_HINT`, `AUTO_UPDATE_HINT`, `PLUGIN_TRUST_WARNING`); the
  JSX renders the key instead.
- Scope: **web-app UI text only**. Not localized (owner decision): plugin
  content/menus, Electron menus, server error text, agent prompts, model
  and provider names, theme names, `promptSegmentName`'s path-derived
  titles, the keymap registry's action labels (`src/core/keyboard.ts`).
  Lesson/agent prose follows the learner's written language by design.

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
  three `replyError(value)` call sites, `Reset`) make a pair ambiguous:
  include a neighbouring unique line, or replace the whole line set.
- Numbers and units inside a value: `keyStatusLine` keeps `{chars}` as the
  bare number; only the wrapper text is translated.
- `npm test | tail` **hides the exit code** — the suite "passed" while a
  test was red. Use:
  ```
  npm test > /tmp/fulltest.log 2>&1; echo EXIT:$?
  grep -E "^EXIT:|^ℹ (tests|pass|fail)" /tmp/fulltest.log
  ```
  Baseline: `tests 5570 / pass 5566 / fail 0`.
- `tsx --test` is memory-hungry: a mid-run OOM kill once truncated the log
  with no summary. Run it as a background process and read the log.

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
