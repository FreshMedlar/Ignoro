# Open work — Ignoro

The single list of what is left. Localization conventions, the owner rulings and
the one remaining Italian click-through live in
[i18n-todo.md](i18n-todo.md); process rules live in `AGENTS.md`.

State: `main` carries the upstream `a37193d6` merge (23 commits, deliberately
ahead of a tag) on top of the `0.8.0-ignoro.1` tree, renamed throughout. Three
drafts exist and nothing is published: `v0.8.0-ignoro.1` and `v0.8.0-ignoro.2`
(6 of 11 assets each, superseded) and `v0.8.0-ignoro.3`, the one that ships.


## 1. Ship the first fork release — cut `v0.8.0-ignoro.3`

Owner decision (2026-12-10): **ship macOS unsigned** rather than pay Apple's
$99/year now; signing stays on the table in §2 and needs no code change when
it happens.

Why a third tag instead of re-running `.2`: the mac job in run `48620184388`
(re-tag `v0.8.0-ignoro.2`) finally got a `macos-26` runner on attempt 6 and
failed in `macOS release → draft` because GitHub exports an absent secret as
the **empty string**: electron-builder's `getCscLink()` skips only
null/undefined, so `CSC_LINK=""` was taken as a certificate path,
`resolveCscLinkPath("")` resolved to the project dir, and `importCertificate`
threw `⨯ …/Ignoro not a file`. `unset CSC_LINK CSC_KEY_PASSWORD APPLE_*` in the
unsigned branch of `.github/workflows/release.yml` fixes it, but a re-run
replays the *tagged* commit's workflow file — so the fix only takes effect on a
new tag.

Remaining steps:

1. Push `.github/workflows/release.yml` + the `0.8.0-ignoro.3` version bump to
   `main`, then push the annotated tag `v0.8.0-ignoro.3` (AGENTS.md checklist;
   the gates job hard-fails when the tag ≠ `v` + `package.json` version).
2. `Package (mac-arm64)` may still lose GitHub's arm64 queue — it is capacity
   roulette, roughly one runner per six attempts on 2026-12-10, each failed
   attempt costing ~15 minutes with no log. Retry with
   `gh run rerun <run-id> -R FreshMedlar/Ignoro --failed` (the `-R` is
   mandatory) until the job actually acquires a runner.
3. `Verify draft release` needs all 11 assets; it has never run yet.
4. **Human-only:** review the draft, write the release notes, **Publish**,
   test-install an artifact. Then delete the superseded `v0.8.0-ignoro.1` and
   `v0.8.0-ignoro.2` drafts *and their tags* (needs the owner's explicit OK —
   deleting a tag is not cleanup we do unasked), and tick §6.

What unsigned means for mac users (verified 2026-12-10): Gatekeeper blocks the
first launch and macOS 15+ has **no Control-click bypass** — they must try
once, then System Settings → Privacy & Security → *Open Anyway*, or run
`xattr -dr com.apple.quarantine /Applications/Ignoro.app`. Auto-update is dead
(Electron: "your application must be signed for automatic updates on macOS"),
so each release is a fresh download. The microphone grant has no stable signing
identity to attach to, so macOS re-asks after a reinstall. Untested: the
`electronLanguages: [en]` trim rewrites files inside the signed-in
frameworks, which on arm64 can invalidate their signatures — if the unsigned
app dies at launch instead of merely being blocked, drop that trim for unsigned
builds.


## 2. macOS signing + notarization — deferred, nothing to do until the owner decides

Windows/Linux are unaffected and macOS ships unsigned; this is only for a
Gatekeeper-friendly, auto-updating mac app. It needs no code change: the
workflow already switches paths when the five secrets exist.

1. Join the [Apple Developer Program](https://developer.apple.com/programs)
   ($99 USD/year) — there is no free tier that can sign or notarize for
   distribution outside the App Store.
2. Create a **Developer ID Application** certificate. No Mac is needed for the
   rest of this: generate the key and CSR with `openssl req -new -newkey
   rsa:2048 -nodes -keyout devid.key -out devid.csr`, upload `devid.csr` at
   developer.apple.com → Certificates, Identifiers & Profiles → Certificates →
   + → Developer ID Application (Account Holder/Admin role required), download
   the `.cer`, and build the `.p12` from it plus the Developer ID G2
   intermediate. Xcode → Manage Certificates does the same thing if a Mac is at
   hand.
3. Add five secrets under **Settings → Secrets and variables → Actions**
   (or `gh secret set <name> -R FreshMedlar/Ignoro`):

   | Secret | Value |
   |---|---|
   | `MAC_CSC_LINK` | base64 of the `.p12` (`base64 -i cert.p12 \| pbcopy`) |
   | `MAC_CSC_KEY_PASSWORD` | the `.p12` export password |
   | `APPLE_ID` | your Apple ID email |
   | `APPLE_APP_SPECIFIC_PASSWORD` | app-specific password from [appleid.apple.com](https://appleid.apple.com) → Sign-In and Security |
   | `APPLE_TEAM_ID` | 10-character Team ID (developer.apple.com → Membership) |

4. That is all — a re-run then takes the signed + notarized path against the
   same tag, no re-tag: `getCscLink()` sees a non-empty `CSC_LINK`, hardened
   runtime and entitlements are already in `electron-builder.yml`, and
   notarization adds up to ~2 hours. Do not set `MAC_CSC_LINK` to an empty
   value: an empty secret is exported as `""`, which electron-builder reads as
   a certificate *path* (§1).

Until then mac users hit Gatekeeper on first launch (System Settings →
Privacy & Security → *Open Anyway*) and mac auto-update is not meaningful.

## 3. Local install on this machine

`~/.local/share/applications/ignoro.desktop` points at the locally built
`dist/Ignoro-0.8.0-ignoro.1-x86_64.AppImage`, with the icon from
`build/icon.png`. Repoint it (or reinstall) once a real release exists. The
original LearnHarness app and its `~/.config/LearnHarness` stay untouched — see
AGENTS.md.

## 4. Upstream sync — only when the owner asks

The owner decides when a sync happens and says so; do not schedule one, and do
not read a `git fetch upstream` as a prompt to merge. The procedure — merge the
tag, resolve for meaning, run the de-brand pass, regenerate, run the checks —
lives in AGENTS.md, which also records the owner's cadence (per upstream release
tag, a week after it) and the one exception (a single urgent fix, cherry-picked).

What follows is reference for that request, not work waiting to be done.

**State 2026-12-10.** `upstream/main` at `a37193d6` is merged *ahead of a tag*,
because upstream has tagged nothing since `v0.8.0` (2026-12-05), which
`v0.8.0-ignoro.1` already carried. That merge was 23 commits: 112 files
(+5464/−567), 15 new, none deleted, 11 conflicts out of 27 files both sides had
touched. Nothing is pending until upstream tags again, and our release number
then needs an upstream version to borrow — upstream `v0.9.0` would make our next
release `0.9.0-ignoro.1`. The `0.8.0-ignoro.2`/`.3` numbers taken on 2026-12-10
were the owner's call: they still name the `v0.8.0` upstream release this fork
descends from, even though the tree carries the untagged `a37193d6` merge.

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

## 5. Fork audit — one question left for the owner

**Where it sits:** not the community catalogue. Browse, its feed and the 503 in
this build are finding C, which is closed. This is the **plugin authoring**
surface: the name plugin authors write in their own TypeScript to get the type
definitions.

**F. Does teaching `learnharness-plugin-api` count as a pointer at upstream?**
`scripts/build-plugin-types.mjs:27` emits a private, type-only package by that
name; the four TypeScript plugins here (`coding-questions`, `drawing-pad`,
`rich-code-blocks`, `ui-showcase`) depend on it as `"file:.sdk"`, and
`docs/plugin-authoring.md` teaches authors to write `import type { … } from
"learnharness-plugin-api"`, as does `docs/plugin-api/README.md`. The package is
never fetched and makes no request: nothing travels but a name an author types.
Someone meets it only by authoring a plugin — the app's own users never see it,
and the authoring kit is a download from a settings section standard mode hides.

The consequences of each answer:

- **Keep it.** Zero work, and `AGENTS.md` already exempts the identifier. It is
  the one upstream name that reaches a developer's own source file.
- **Rename to `ignoro-plugin-api`.** The generator, every plugin's
  `package.json` and lockfile, the guides and the authoring zip move together,
  and a plugin already written against the old name breaks unless the SDK keeps
  a second entry name as an alias.
- **Keep the name, stop teaching it.** Doc-only, but then authors simply see it
  in the lockfile without documentation.

Findings A–E are fixed and G is ruled; their evidence is in git history and in
`scripts/rebrand/README.md`.

## 6. `/download` verification — blocked until a release publishes

`ignoro-billing`'s `static/download.html` has three buttons — *Scarica per
Windows / macOS / Linux* — all pointing at
`https://github.com/FreshMedlar/Ignoro/releases`. Verified 2026-12-10: **0
releases** exist, so all three land on an empty page (only the tags
`v0.8.0-ignoro.1` and `v0.8.0-ignoro.2` exist, both from unshipped drafts). CI is
*not* blocked by the Actions allowlist — that was resolved 2026-12-07; the
blocker is §1.

Checklist for the day the first `v0.8.0-ignoro.n` publishes:

1. `curl -s https://api.github.com/repos/FreshMedlar/Ignoro/releases/latest`
   returns `draft: false` and 11 assets.
2. Each button resolves (they share one URL, so this is one check of the page
   plus three of its contents): a Windows `.exe`, a macOS `.dmg` (arm64), and
   Linux `.AppImage` + `.deb`.
3. The release notes name the version and the upstream release it carries.
4. If any platform's artifact is missing, `static/download.html` in the billing
   repo must say so rather than link to a page that cannot fulfill it.
