# Open work — Ignoro

The single list of what is left. Two documents hold the detail: the release
backlog in [release-todo.md](release-todo.md) and the localization handoff in
[i18n-todo.md](i18n-todo.md). Process rules live in `AGENTS.md`.

State: `main` carries the merged upstream v0.8.0 tree, the fork is renamed
throughout, versions are `0.8.0-ignoro.1`, and the Windows/Linux build path is
green. Nothing is published.

## 1. Ship the first fork release — blocked on the macOS runner

- **Blocker.** `Package (mac-arm64)` on `macos-26` is cancelled with
  `runner_name: ""` and zero steps: GitHub assigns no runner, so no build ever
  runs. Reproduced on three attempts; upstream's identical job succeeds, so the
  workflow is not the fault. `Standalone (mac-arm64)` in CI fails the same way,
  which is why the CI badge is red while every other job is green.
  Next: retry when the pool is healthy, then GitHub support if it persists.
- Once mac produces assets, the draft holds 11 and the human steps follow:
  review, write notes, **Publish**, then test-install an artifact.
- The auto-updater cannot be proven until something is published: it currently
  reports `No published versions on GitHub`, which is correct while only a
  draft exists. `allowPrerelease` is already set, so `-ignoro.N` builds will be
  offered once a release exists.

## 2. Release housekeeping — done

The stale `v0.7.1` draft (6 pre-merge assets) and its tag were removed on
2026-12-07, locally and on the remote, so the fork carries no releases and no
tags. `v0.8.0-ignoro.1` will be the first.

## 3. Italian for the surfaces the upstream merge brought

**Done.** The dictation block (`settings.dictation.*`, `dictLang.label` /
`hintLabel` / `hintBatch` / `hintCustom`) and the chat lines the merge added
(`chat.plan`, `chat.closePlan`, `chat.evaluating`, `chat.evaluatingBadge`,
`chat.thinking`, `chat.thinkingBadge`, `chat.retrying`, `chat.wentWrong`) are
keyed in English and Italian; the Core-plugins empty state reuses
`settings.plugins.emptyCore`.

**Won't translate.** The community-plugin surface (catalog browser, restricted
mode, trust warning, install help) stays English because standard mode hides it
— `STANDARD_USER_SETTINGS = true` drops that nav entry. Translating it is
prerequisite work the day it is unhidden; the strings are still literals in
`components/settings/plugins-section.tsx` and
`components/settings/community-plugin-browser.tsx`.

**Residual.** A few dictation strings (engine-menu placeholders, Parakeet
status hints, "Cancel"/"Remove"/"Save", client-authored error lines) remain
English; [i18n-todo.md](i18n-todo.md) lists them. The owner's end-to-end
Italian click-through is still the last task there.

## 4. Local install on this machine

`~/.local/share/applications/ignoro.desktop` points at the locally built
`dist/Ignoro-0.8.0-ignoro.1-x86_64.AppImage`, with the icon from
`build/icon.png`. Repoint it (or reinstall) once a real release exists. The
original LearnHarness app and its `~/.config/LearnHarness` stay untouched — see
AGENTS.md.

## 5. Next upstream sync

Per upstream release tag, one week after upstream tags it. The procedure,
including `npm run debrand`, the regeneration steps and the verification
commands, is in AGENTS.md under *Upstream merges and the de-brand pass*.

## Not our problem

The pull requests that appear in GitHub's UI from time to time belong to
`amosblomqvist/learnharness`. This fork has none — zero in any state — so they
need no action here.
