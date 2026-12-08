# Open work — Ignoro

The single list of what is left. Two documents hold the detail: the release
backlog in [release-todo.md](release-todo.md) and the localization handoff in
[i18n-todo.md](i18n-todo.md). Process rules live in `AGENTS.md`.

State: `main` carries the merged upstream v0.8.0 tree, the fork is renamed
throughout, versions are `0.8.0-ignoro.1`. The first release is launched: the
tag `v0.8.0-ignoro.1` is pushed and its draft holds the 6 windows/linux
assets; only the mac job is pending GitHub's arm64 queue. Nothing is
published.

## 1. Ship the first fork release — blocked on the macOS arm64 queue

- **Blocker.** `Package (mac-arm64)` on `macos-26` loses GitHub's arm64 queue
  lottery: the job queues ~15 minutes, then GitHub auto-cancels it with "The
  job was not acquired by Runner of type hosted even after multiple attempts".
  Upstream's identical job succeeds — the pool is intermittently healthy — and
  `Standalone (mac-arm64)` in CI reddens the badge for the same reason.
- **2026-12-08:** the release was launched (tag `v0.8.0-ignoro.1`, run
  48180983005): gates green, draft created, windows and linux packaged and
  uploaded (6 of 11 assets). Mac lost the queue twice — the first attempt plus
  one `rerun --failed` — so the owner stopped the retry loop for the night.
- **Next: restart the retry loop** (owner plan: tomorrow). The exact commands
  are §2 of [release-todo.md](release-todo.md); in short, re-run only the
  failed mac job every ~20 minutes — the tag and draft already exist and
  nothing is re-pushed — until a runner picks it up.
- Once mac lands its 5 assets the draft holds 11, `Verify draft release` gates
  it automatically, and the human steps follow: review, write notes,
  **Publish**, then test-install an artifact.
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
