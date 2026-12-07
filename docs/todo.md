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

## 2. Release housekeeping — owner decision

- The `v0.7.1` draft holds 6 pre-merge assets (Linux + Windows, no mac) and can
  never be published as-is. Delete it or leave it as history; it is invisible
  to users and to the updater either way.
- `v0.7.1` remains tagged on the remote from that aborted attempt and must
  never be reused; the next tag is `v0.8.0-ignoro.1`.

## 3. Italian for the surfaces the upstream merge brought

The merge arrived with UI that never existed during the i18n wave: the whole
community-catalog section, the dictation engine rows and their settings, the
plan chip's "Close the plan" state, and batch-mode dictation wording. All
English only. [i18n-todo.md](i18n-todo.md) lists them file by file; the Italian
wording is the owner's call, and the owner's end-to-end click-through is still
the last task there.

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
