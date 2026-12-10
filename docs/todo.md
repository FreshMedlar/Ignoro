# Open work — Ignoro

The single list of what is left. Localization conventions, the owner rulings and
the one remaining Italian click-through live in
[i18n-todo.md](i18n-todo.md); process rules live in `AGENTS.md`.

State: `main` carries the upstream `a37193d6` merge (23 commits, deliberately
ahead of a tag) on top of the `0.8.0-ignoro.1` tree, renamed throughout. One
draft release exists — `v0.8.0-ignoro.1`, 6 of 11 assets — and nothing is
published.

## 1. Ship the first fork release — blocked on the macOS arm64 queue

`Package (mac-arm64)` on `macos-26` is the blocker, and it is **not a build
failure**: the job queues ~15 minutes, GitHub never assigns a runner
(`runner_name` empty, 0 steps, so there is no log to read) and auto-cancels it
with "The job was not acquired by Runner of type hosted even after multiple
attempts". Upstream's identical job gets a runner, so it is a capacity lottery
in GitHub's arm64 pool, not a fork-specific defect. Every push to `main`
reddens the CI badge the same way while every real gate stays green. Checked
2026-12-10: run `48180983005`, attempts 1–4 lost the queue, Windows and Linux
packaged and uploaded, `Verify draft release` has never run.

**Retry — each invocation is a fresh ~15-minute window:**

1. Do not re-push the tag or touch the draft: both exist and hold the six
   Windows/Linux assets.
2. `gh run rerun 48180983005 -R FreshMedlar/Ignoro --failed`
   The `-R` is mandatory — a bare `gh` in this clone resolves to *upstream's*
   repo, and its runs are not evidence about the fork. If GitHub refuses
   because the run is cancelled, rerun all jobs instead (safe, slower: gates
   re-check and Windows/Linux re-upload their same-named assets into the same
   draft).
3. Repeat every ~20 minutes; off-peak hours queue better.
4. When a runner is assigned, the build takes ~20–40 minutes (Apple's
   notarization queue can stretch it; the job timeout is 180 min) and mac
   uploads its five assets — dmg, updater zip, both blockmaps, `latest-mac.yml`.
   The draft then holds 11 and `Verify draft release` gates it automatically.

**If days of retries keep losing**, the owner has not chosen between: GitHub
support (the annotation pair is the evidence); a paid larger `macos-26` runner
(billed per minute even on public repos — needs billing, a `runs-on` edit and a
re-tag); or dropping the layered icon so packaging can run on the big
`macos-15` arm64 pool (`.github/workflows/release.yml` records why `macos-26`
is pinned).

**After a green run** the human-only steps are AGENTS.md's release checklist:
review the draft, write notes, **Publish**, test-install an artifact, keep the
repo public. The auto-updater cannot be proven until something is published —
it reports `No published versions on GitHub`, which is correct while only a
draft exists; `allowPrerelease` is set, so `-ignoro.N` builds are offered once
a release exists.

## 2. Official macOS releases (signing + notarization) — not required to ship

Windows/Linux are unaffected and macOS builds run unsigned; this is only for a
Gatekeeper-friendly, auto-updating mac app.

1. Join the [Apple Developer Program](https://developer.apple.com/programs)
   ($99 USD/year).
2. Create a **Developer ID Application** certificate (Xcode → Settings →
   Accounts → team → Manage Certificates → + → Developer ID Application).
3. Export it as a `.p12` and add five secrets under **Settings → Secrets and
   variables → Actions**:

   | Secret | Value |
   |---|---|
   | `MAC_CSC_LINK` | base64 of the `.p12` (`base64 -i cert.p12 \| pbcopy`) |
   | `MAC_CSC_KEY_PASSWORD` | the `.p12` export password |
   | `APPLE_ID` | your Apple ID email |
   | `APPLE_APP_SPECIFIC_PASSWORD` | app-specific password from [appleid.apple.com](https://appleid.apple.com) → Sign-In and Security |
   | `APPLE_TEAM_ID` | 10-character Team ID (developer.apple.com → Membership) |

4. That is all — the release workflow detects the five secrets and runs the
   signed + notarized path; hardened runtime and entitlements are already in
   `electron-builder.yml`. Notarization can take ~2 hours.

Until then, unsigned mac users must right-click → Open, and mac auto-update is
not meaningful.

## 3. Local install on this machine

`~/.local/share/applications/ignoro.desktop` points at the locally built
`dist/Ignoro-0.8.0-ignoro.1-x86_64.AppImage`, with the icon from
`build/icon.png`. Repoint it (or reinstall) once a real release exists. The
original LearnHarness app and its `~/.config/LearnHarness` stay untouched — see
AGENTS.md.

## 4. Next upstream sync

**Cadence.** Sync per upstream release tag, one week after it: upstream tags a
release, we wait seven days so the immediate regressions surface upstream, then
merge *that tag*. Never merge per commit — the cost of a sync is the conflict
set plus the de-brand pass plus one verification run, not the commit count. The
single exception is one urgent fix, which gets `git cherry-pick -x` and the same
pass and checks, and the next bulk merge recognises as already applied.

**State 2026-12-10.** `upstream/main` at `a37193d6` is merged *ahead of a tag*,
because upstream has tagged nothing since `v0.8.0` (2026-12-05), which
`v0.8.0-ignoro.1` already carried. That merge was 23 commits: 112 files
(+5464/−567), 15 new, none deleted, 11 conflicts out of 27 files both sides had
touched. Nothing is pending until upstream tags again, and our release number
then needs an upstream version to borrow — upstream `v0.9.0` would make our next
release `0.9.0-ignoro.1`; `0.8.0-ignoro.2` would name a `0.8.0` the tree no
longer matches.

**Sizing the next one before touching the tree.**

```sh
git fetch upstream --tags
git ls-remote --tags upstream | tail -6        # what upstream has tagged
git log --oneline $(git merge-base HEAD upstream/main)..upstream/main | wc -l
git merge-tree --write-tree --name-only HEAD upstream/main
```

The last line is a merge dry run: it prints the resulting tree id, then one
trailing line per conflicted path, and exits non-zero when there are conflicts.
It writes nothing, so it is the cheap way to know the conflict set before
committing to a merge. Overlap is the real measure — `comm -12` of
`git diff --name-only <base>..HEAD` and `<base>..upstream/main` — because a file
only conflicts if both sides changed it.

**What this merge cost beyond the AGENTS.md checklist.** Four classes of
conflict: naming-only docs (take upstream's text, keep "Ignoro"), import blocks
where both sides added one, UI that upstream rewrote and we had localized (the
question dock's shared option/confidence components, the table copy path, the
extracted `GraphEmptyState`), and one policy conflict where upstream re-imported
`COMMUNITY_FEED_URL` into the catalogue — taken as upstream's
`verifyCommunityPluginPackage`, minus the feed address, because this build
configures none and still answers Browse with 503. Regenerating
`docs/plugin-api` produced 22 pages and one new key (`graph.loadFailed`), and
one upstream test needed a standard-mode fallback (see the traps below).

**Three traps, worth knowing before the next sync:**

- **After an upstream plugin-API change, regenerate all four `.sdk` copies**,
  not just the plugin whose sources use the new members:
  `cd plugins/<name> && node ../../scripts/build-plugin-types.mjs .sdk` for
  `coding-questions`, `drawing-pad`, `rich-code-blocks` and `ui-showcase`.
  All four publish the same package id and version, so TypeScript resolves
  every `learnharness-plugin-api` import to whichever copy it loads first —
  three stale copies produced 60 phantom "no exported member" errors in
  `ui-showcase` that regenerating its own copy alone did not fix.
- **Standard mode has no model pill.** Upstream tests that click
  `[data-testid="stats-model"]` need a fallback; that assertion in
  `tests/stats-cache-interaction.test.tsx` now falls back to the bar row.
- **`npm run debrand` rewrites prose, so prose naming the ORIGINAL installation
  belongs in this file.** It is on the pass's skip list for exactly that
  reason; a guide naming the original app gets rewritten into a false sentence.
  See `scripts/rebrand/README.md`.

## 5. Test-isolation leakage into the dev data dir

**Mechanism.** `config.ts:20` reads `LH_DATA_DIR` once, at module load, to set
`DATA_ROOT`. A test that *statically* imports a store or server module gets that
import hoisted above any later `process.env.LH_DATA_DIR = …` assignment, so the
seam is stale by the time the module reads it and every write lands in the
repo-root `data/` — the developer's real data dir — instead of the test's
scratch directory. The discipline that avoids it is written at the top of
`tests/chat-birth-stamp.test.ts`: set the seam **before** the first import that
transitively loads `config.ts`, and reach every app module after it through
`await import()`.

**What is in there now (2026-12-10).** `data/chats` holds 877 files, `data/jobs`
510, and there is a test-written `data/settings.json`. Fixture and real chats are
mixed in that tree; earlier records put the fixture share at ~850 chats.

**a) Clean up the leaked artifacts — carefully.** Match, never bulk-delete: the
dev's own chats live in the same directory. The usable tell is the model id the
record carries — fixture-side ids are the ones the suite hard-codes
(`claude-fable-5`, `faux-1`, `unknown:unpriced`, `test`, and the
`github-copilot-subscription/…` prefix), while a genuine chat from this build
carries the proxy's `deepseek-…` id. Review a directory listing against those,
keep a copy of anything ambiguous, and never run a wildcard delete over `data/`.

**b) Sweep the rest of the suite for the same hole.** The smell is a *static*
import of `config.ts`, `src/store/*` or `src/server/*` in a test that also sets
`LH_DATA_DIR`. Cheap audit: list the tests that mention the seam
(`git grep -l LH_DATA_DIR -- 'tests/*.ts'`) and check each one's import list; the
fix is the migration's pattern, not a per-test workaround — the env assignment
first, every config-loading import behind `await import()`.

## 6. Fork audit — one question left for the owner

**F. Does teaching `learnharness-plugin-api` count as a pointer at upstream?**
`AGENTS.md` deliberately keeps that package name, the `x-learnharness-*` headers
and `skills/learnharness-plugins/`. What is at stake is narrower than it looks:
`scripts/build-plugin-types.mjs:27` emits a private, type-only package by that
name, plugins depend on it as `file:./.sdk`, and `docs/plugin-authoring.md`
teaches authors to write `import type { PluginFrontendContext } from
"learnharness-plugin-api"` — as does `docs/plugin-api/README.md`. Nothing is
fetched and no request leaves the machine, so the only thing travelling is a
name an author types into their own source.

The question is whether that name is a "link pointing a user at LearnHarness".
The consequences of each answer:

- **Keep it.** Zero work, and the exemption already covers it. This is the only
  upstream identifier a plugin author sees while writing code.
- **Rename to `ignoro-plugin-api`.** The generator, every plugin's
  `package.json` and lockfile, the guides and the extracted authoring zip move
  together, and any plugin written against the current name breaks unless the
  SDK keeps a second entry name as a compatibility alias.
- **Keep the name, stop teaching it.** Doc-only, but it removes the type path
  authors need and leaves them importing undocumented.

Findings A–E are fixed and G is ruled; their evidence is in git history and in
`scripts/rebrand/README.md`.

## 7. `/download` verification — blocked until a release publishes

`ignoro-billing`'s `static/download.html` has three buttons — *Scarica per
Windows / macOS / Linux* — all pointing at
`https://github.com/FreshMedlar/Ignoro/releases`. Verified 2026-12-10: **0
releases** exist, so all three land on an empty page (only the tag
`v0.8.0-ignoro.1` exists, from the unshipped draft). CI is *not* blocked by the
Actions allowlist — that was resolved 2026-12-07; the blocker is §1.

Checklist for the day the first `v0.8.0-ignoro.n` publishes:

1. `curl -s https://api.github.com/repos/FreshMedlar/Ignoro/releases/latest`
   returns `draft: false` and 11 assets.
2. Each button resolves (they share one URL, so this is one check of the page
   plus three of its contents): a Windows `.exe`, a macOS `.dmg` (arm64), and
   Linux `.AppImage` + `.deb`.
3. The release notes name the version and the upstream release it carries.
4. If any platform's artifact is missing, `static/download.html` in the billing
   repo must say so rather than link to a page that cannot fulfill it.
