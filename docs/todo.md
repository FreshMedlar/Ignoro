# Open work — Ignoro

The single list of what is left. The per-release procedure is
[release-runbook.md](release-runbook.md); localization conventions and the one
remaining Italian click-through are [i18n-todo.md](i18n-todo.md); process rules
are `AGENTS.md`.

State: **`v0.9.3-ignoro.2` is the published release** (2026-12-29 21:33 UTC,
11 assets, macOS unsigned, marked Latest) and the site's three page files and
its live `/download` point at it (ignoro-billing `c44de98`, deployed
2026-12-29 ~21:35 UTC outside the 03:00 window at the owner's explicit
request, verified live). `v0.8.0-ignoro.4` (2026-12-12) is superseded.
`v0.8.0-ignoro.5` exists only as an **unpublished draft** (run from
2026-12-22 16:02 UTC, mac job short of arm64 runners) — it never shipped and
is superseded.

`main` carries the upstream **0.9.0–0.9.3** merge on the `0.9.3` triple (97
upstream commits, typecheck/lint/`npm test` green: 6688 tests, 4 skipped, 0
failing). The sync is open again — see `AGENTS.md` → *Upstream merges*.

**Shipped: `v0.9.3-ignoro.2`** (Desktop release run from 2026-12-22 19:10 UTC,
fully green; published 2026-12-29 21:33 UTC), which supersedes the `.5` draft. `0.9.3-ignoro.1` was tagged and then deleted before
shipping: every packaging job died in `node scripts/build-server.mjs` with
`REFUSING: … unexpected repository entry: tests`, because the 0.9.3 trace
dragged three `tests/fixtures/` JSONs into the standalone root. Fixed in
`c39dd0d1` by excluding `tests/**/*` from the trace — the fix the guard itself
points at. Anything that widens the trace again shows up as that same refusal,
which is why the guard was not taught to prune `tests`.

**The red `CI` runs on `main` are the arm64 runner queue, not code.** Every
`CI` run since the `c39dd0d1` fix fails solely because `Standalone (mac-arm64)`
never acquires a hosted runner — the job ends `cancelled` with the annotation
`The job was not acquired by Runner of type hosted even after multiple
attempts` (GitHub capacity constraints; latest run `52610738924`, 2026-12-29,
on `172b9518`). `Typecheck, tests, lint`, `Standalone (linux-x64)` and
`Standalone (windows-x64)` are green on every one of those runs, which is what
marks it as capacity per runbook §4: restart only the mac job
(`gh run rerun <run-id> -R FreshMedlar/Ignoro --job <mac-job-id>`), never
re-tag. The release run itself was unaffected — the `Desktop release` run for
`v0.9.3-ignoro.2` (`51145433590`) was fully green, all six jobs including
`Package (mac-arm64)` and `Verify draft release`, and the draft held 11 assets
before publication on 2026-12-29. These red runs are not the 2026-12-22 18:31 UTC failures above: those
were the real `tests/`-in-payload bug, already fixed.


## 1. macOS signing + notarization — deferred, nothing to do until the owner decides

Windows/Linux are unaffected and macOS ships unsigned; this is only for a
Gatekeeper-friendly, auto-updating mac app. It needs no code change: the
workflow already switches paths when the five secrets exist.

1. Join the [Apple Developer Program](https://developer.apple.com/programs)
   ($99 USD/year) — there is no free tier that can sign or notarize for
   distribution outside the App Store.
2. Create a **Developer ID Application** certificate. No Mac is needed for the
   rest of this: generate the key and CSR with
   `openssl req -new -newkey rsa:2048 -nodes -keyout devid.key -out devid.csr`,
   upload `devid.csr` at developer.apple.com → Certificates, Identifiers &
   Profiles → Certificates → + → Developer ID Application (Account Holder/Admin
   role required), download the `.cer`, and build the `.p12` from it plus the
   Developer ID G2 intermediate. Xcode → Manage Certificates does the same thing
   if a Mac is at hand.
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
   value: an empty secret is exported as `""`, which electron-builder reads as a
   certificate *path* (see the traps in `release-runbook.md`).

Until then mac users hit Gatekeeper on first launch (System Settings →
Privacy & Security → *Open Anyway*) and mac auto-update is not meaningful:
Electron refuses to auto-update an unsigned macOS build, the microphone grant
re-prompts after a reinstall, and the shipped build is `--mac --arm64` only.

## 2. Update consent ships next; the token dead end is already closed

### 2a. Done — token recovery, in `v0.8.0-ignoro.4`

`e1869092` (2026-12-12) closed a dead end found on the installed build: a connect
rotates only the profile's token, so every earlier device is orphaned, and the app
answered `401 Invalid API token` with the sign-in screen unreachable —
`setupStage` reports "pickers" whenever a provider key EXISTS, and a dead key still
exists. Now the two read-only proxy fetches separate a 401 from every other
failure, and a 401 clears the refused key, records `data/ignoro-connection.json`
and emits `ignoro-disconnected`, so setup returns to its sign-in stage with a
"your connection expired" lead (EN + IT). A 5xx, a 429 or a timeout clears
nothing. A token a real env var owns (`dev .env.local`) survives, and the marker
records `cleared: false` rather than claiming a cure the app cannot perform.

Shipped in `v0.8.0-ignoro.4`, so a `.4`+ install recovers by itself. `.3` users
reach the fix the old way: that build installs a downloaded update when it
quits. On `.3` itself the by-hand recovery is still the only one — quit the app,
delete `IGNORO_API_KEY` from `~/.config/Ignoro/auth.json`, reopen and sign in —
which is why the runbook says never to suggest "Reset app connection" to a `.3`
user: on that build it causes the dead end instead of clearing it.

Deliberately not covered: a token refused *mid-turn* still shows the proxy's JSON
in the chat error, because recovery runs at the next catalog refresh (app start,
or the models route), not inside the failing request.

### 2b. Owed — a downloaded update installs only on Restart (carried by `0.9.3-ignoro.2`)

electron-updater's `autoInstallOnAppQuit` defaults to **true**, and with
`autoDownload` on that made quitting replace the running app: owner-found on
2026-12-12, closing `.3` swapped its AppImage for the `.4` one with no click
(the version is part of the filename, so the file is replaced under the new
name and `.desktop` entries are repointed). It is now `false` — the banner's
Restart, or the Settings row, is the only install path — and the EN/IT copy that
promised "installs when you quit" moved with it.

**Still nothing published with this fix.** The `.5` run that should have
carried it is an unpublished draft, so every installed build keeps installing on
quit: `.3` and `.4` users drift forward automatically, and only a build that
carries the fix starts asking. `0.9.3-ignoro.2` carries it; ship that one
through the ordinary checklist (never a re-tag of a published tag).

The consequence to expect once it ships: a user who never clicks Restart never
updates. The staged download waits in `~/.cache/<name>-updater/pending`
(~210 MB) and is revalidated rather than re-downloaded, and the banner comes
back on every launch because dismissal is per-window. If that turns out to be
too quiet, the follow-up is a prompt on quit, not a return to silent installs.

## 3. Background work now rides the model policy — one owner decision left

Found on the installed `.4` build (2026-12-21): handing the app a PDF produced
`PDF failed: No DeepSeek key is set — add one in Settings → Providers`, and the
research job dispatched in the same turn refused identically (`logs/main.log`:
`provider_key_missing`, `provider: deepseek`, `slots: ["vision"]` / `["cheap"]`).
The conversation ran fine on `ignoro/deepseek-v4-1-flash-1017`: only BACKGROUND
work was broken, because the job and pipeline-stage engines resolved the RAW
settings record (`resolveRoleSpec(role, settingsStore.readSettings())`) while the
policy overlay existed only in `effectiveSettings()`. A profile that still
carried BYOK slots therefore had every sub-agent demand a key standard mode has
no screen for — and the site's per-tier/per-role model and reasoning choices
never reached background work at all.

Fixed (owner-approved 2026-12-21): `resolveEffectiveRoleSpec` in
`src/core/settings-resolution.ts` resolves a role from the OVERLAID settings (the
view the conversation already used), `chat-handler` wires both seams through it,
and `providerKeyMissing` now speaks standard mode — `… key is set — sign in again
to Ignoro to continue` — while the matcher still recognises the two earlier
wordings so old job records keep their info tone. Verified against a copy of the
live profile with the failing BYOK slots reinstated: before = `deepseek` with no
key, after = `ignoro/deepseek-v4-1-flash-1017` with the key present.

Still owed — an OWNER DECISION, not a bug to guess at: `withPolicy` gives a
background role the policy does not name its own base entry, which is the
record's override **or** the record's slot. With a policy that names only the
tiers (`models` + `slots`, no `roles`) and a stale BYOK slot in the record, a
background role still resolves that stored slot (reproduced: `researcher`,
`visualMaker`, `extractor` stay `deepseek` while `pdfReader` is corrected). The
2026-12-09 note says an unnamed role "resolves through its slot like everything
else", but the 2026-12-10 one says it "keeps its own override", and `base` can no
longer tell an override from a slot-derived model. Today's live policy names
every role, so this is latent. Deciding it means choosing whether a stored
per-role model override may survive the overlay in standard mode.

Same class, not touched: side questions still resolve through
`resolveSideQuestionSpec(chat.settings, readSettings())` (`src/server/side-chat.ts`),
so a stale BYOK strong slot would refuse a side question the same way. It reads
the chat's own thinking level as well, so making it use the overlaid view is a
separate, conversation-side decision rather than a mechanical port of the job
seam.

Also left alone deliberately: the refused-job cards still read "needs a provider
key" / "Add a key" (`art.needsProviderKey`, `art.addKey`, EN + IT). In standard
mode the button already opens the setup dialog's sign-in stage, so the copy is
mildly off rather than a dead end; changing it is new i18n copy in both locales.

## 4. Large local PDFs kill the app — diagnosis, options, OWNER DECISION OWED

Owner-reported 2026-12-21, reproduced twice on the installed `.4` build. Evidence
from `~/.config/Ignoro`: job `job_mxxo2bu0_efade137` (kind `pdf`) was started at
19:27:10 on `~/Downloads/The_Virginians…pdf` — **107,852,419 B ≈ 103 MiB**, an
Internet Archive scan — and never left `activity: "pdf_info: triaging"`. At
19:29:22 `logs/main.log` recorded `server exited (code=null signal=SIGKILL)`: the
kernel killed the Next server child (15.9 GB RAM, **no swap**, `dmesg` not
readable unprivileged). The turn itself had cost one model call, so this is the
local pipeline, not the proxy.

### Why it dies

1. Every tool call re-reads the WHOLE file: `openDocument()` is
   `fs.readFile` → `new Uint8Array(buffer)` (`subagents/pdf-ops.ts:67-72`) — a
   Buffer plus a full copy, ~2× the file, before pdfjs even parses. A routine
   reader session opens it five times (probe → info → search → extract →
   render; `pdf_render` has its own `fs.readFileSync` at `headless.ts:656`).
2. `pdf_info` walks EVERY page with `getTextContent()` **and**
   `getOperatorList()` (`pdf-ops.ts:157-166`). On a scan the operator lists
   materialize the image XObjects, so RSS grows with the whole book — that is
   where the 2.5 minutes and the kill happened.
3. No guard anywhere on this path: `checkPdfPath` only does `fs.stat().isFile()`
   (`tools/jobs.ts:153`), `maxIterations` is never passed (`runner.ts:529-537`),
   there is no wall clock, and the server child gets no `--max-old-space-size`
   (`electron/main.cjs:226-233`).
4. Every OTHER ingestion surface has a ceiling, which is what makes the gap an
   oversight rather than a policy: web PDFs 25 MB (`tools/pdf-read.ts:30`),
   figure annotation 64 MiB (`tools/pdf-figure.ts:13`), notes import 25 MB /
   1000 pages (`lib/notes-import-limits.ts`, `app/api/graph/import/route.ts:57`).

### The crash loop (handled by hand this time)

`recoverStaleJobs()` re-spawns any job left `running` with no result on the next
`/api/jobs` poll (`src/server/jobs.ts:800-810`), so opening the app again resumes
the same read. That record was settled manually on 2026-12-21 (status `error`,
delivery `delivered`) so launch cannot re-run it. Any future crash leaves the
same trap — worth knowing before reporting an "app crashes on start" bug.

### Done — the catalogue (owner decisions 2026-12-21)

The owner's design: read the size first, and when the file is too big to triage,
INDEX it instead — no model involved. Chosen thresholds, one refusal ceiling:

| Answer | Value |
|---|---|
| Catalogue when | **> 64 MiB OR > 300 pages** (either axis) |
| Refuse outright above | **512 MiB** |
| A big PDF with no text layer | catalogue metadata only; the agent decides whether to render |
| Who turns the catalogue into lesson material | the agent reads the index — no summarising model call |
| Where it surfaces | folded into the existing `pdf` tool, no new tool to learn |

What landed:

- `src/core/pdf-limits.ts` — the ladder above as one pure `pdfReadingDecision`.
- `src/agent/subagents/pdf-catalogue.ts` — the LLM-free index: a TEXT-ONLY page
  walk (no operator lists, so no page image is ever decoded), `page.cleanup()`
  after each page, the document's own outline resolved through its destination
  table, and a cache at `data/pdf-index/<sha1(path,size,mtime)>.json` holding
  every page's Markdown. `complete: false` when the 120 s budget ran out.
- `src/agent/subagents/pdf-ops.ts` — one open per job (`openPdfSession`), a
  view of the file instead of a second copy of its bytes, and `task.destroy()`
  in a `finally` for info/extract/search (they used to leak the whole document;
  only `pdfProbe` ever destroyed one).
- `src/agent/subagents/pdf-reader.ts` — prepares the source once, decides the
  mode, closes the document right after cataloguing, and serves
  `pdf_info`/`pdf_extract`/`pdf_search` from the cache. `pdf_render` is
  unchanged (≤6 named pages).
- `src/agent/tools/jobs.ts` — the ceiling refuses at ADMISSION, in the teacher's
  turn, so no job is dispatched to die.
- `tests/pdf-catalogue.test.ts` — the ladder, the index, cache identity, search
  and extract from cache, and the single-open session (synthetic PDF, no
  fixture binary).

Measured on the file that crashed the app (103 MiB, 496 pages):

| Path | Result |
|---|---|
| Catalogue, cold | 496 pages in **3.2 s**, **peak RSS 732 MB**, 489 pages with text, 1 019 842 chars, cache 1.1 MB |
| Catalogue, warm | **65 MB RSS, no open at all** — the index answers |
| Shipped triage (`pdfInfo`, old) | **> 4.4 GB, never finished a page walk** (watchdog kill at 4.5 GB) |

Still owed (not chosen, so not invented):

- **the reader's own iteration cap and wall clock.** `maxIterations` is still
  never passed (`runner.ts`), so a reader that keeps calling tools is bounded
  only by the learner pressing END. A number is the owner's call.
- **the whole-file open.** Even the catalogue pays ~700 MB to open a 103 MiB
  file (pdfjs parses from `data:`). A `PDFDataRangeTransport` over `fs` would
  make that proportional to the pages touched and would let the 512 MiB ceiling
  rise; measured ratio today is ~6.8× the file size, which is why the ceiling is
  where it is.
- **no cache eviction.** `data/pdf-index/` keeps one JSON per indexed file
  version (~1.1 MB for 500 pages) and nothing prunes it. Small, but a folder of
  scans adds up; a size cap or an age sweep is a one-liner once the owner picks
  a policy.
- **`getOutline()` is empty on this book** (an Internet Archive scan), so the
  catalogue falls back to per-page first lines. Nothing to fix; the readout says
  so instead of pretending there is a table of contents.

## 5. Fork audit against upstream v0.9.3 — owner review required

Read-only audit of `upstream/main` / `v0.9.3` at
`0f4252e283bce5b37b1f91fe8e6f505287e307d5` against fork HEAD
`b8f262e26bb2583b0264c41b4809374d6c4cebf1`: **339 files**, **+10,426 / −11,215**,
**120 commits**. Six specialist reviews covered auth, tools, state, desktop, UI
and the full diff; the strongest findings were independently reproduced with
temporary directories and synthetic paths.

**No fixes have been authorized or applied.** Items below are audit findings,
not implementation decisions. Sections 3 and 4 already record related owner
decisions and PDF work; this section preserves those distinctions rather than
silently choosing a behavior.

### 5.1 Highest-priority confirmed findings

- [x] **A1 — Previous-product credentials are no longer protected from agent
  file reads (High) — FIXED in `0eda52d5` (2026-12-29).** `electron/main.cjs:50-69` moved the profile to Ignoro,
  while `src/agent/tools/fs-shared.ts:105-127` protected only the current
  `AUTH_FILE` and its sibling subscription credentials.
  `src/agent/tools/read.ts:125-128` returns resolved file contents to the model.
  A synthetic check returned `true` for the current Ignoro
  `auth.json` / `chatgpt-credentials.json` / `github-copilot-credentials.json` /
  `xai-credentials.json`, and `false` for the corresponding previous-profile
  paths. If the documented old profile exists and file access permits the path,
  a prompt-injected agent could request its old credentials. **The real previous
  profile was not accessed.** Exploitation was conditional on profile existence,
  file-access settings and a malicious/erroneous tool call; the denial
  regression itself was confirmed.
  **Fix (owner decision 2026-12-29):** the previous product's whole profile tree
  is now denied to every agent file tool (read/ls/find/grep, explicit paths and
  walks) via `LEGACY_PROFILE_PATHS` in `src/agent/tools/legacy-profile.ts`
  (`.config/LearnHarness`, `Library/Application Support/LearnHarness`,
  `AppData/Roaming/LearnHarness`), spread into `SENSITIVE_HOME_PATHS`. The
  strings must keep the upstream spelling (they name the on-disk directory), so
  that file and `tests/source-access.test.ts` are on the debrand pass's SKIP
  list with reasons — verified `npm run debrand` reports nothing to rewrite.
  Tests: pinned location array extended plus an explicit A1 case (auth.json and
  browser Cookies denied, lookalike siblings readable).

- [x] **A3 — Sign-in reports success without refreshing or validating the new
  connection (High) — FIXED in `090f0f7f` (2026-12-29).** `src/server/ignoro-auth.ts:89-110` saved the token, seeded
  slots and emitted success without a catalog/policy fetch. Only
  `POST /api/models` refreshed Ignoro state; the client follow-up GET did not
  (`app/api/models/route.ts:12-31`). In a previously signed-out process, connect
  made **zero fetches** and immediately resolved the compiled relay at `low`;
  an explicit refresh then fetched `/models` and `/model-policy` and resolved
  the stub proxy's `site-model` at `high`. First sign-in and account rotation
  could therefore use compiled or stale routing until restart/explicit refresh.
  A second reproduction with a real environment `IGNORO_API_KEY` returned
  `ok: true`, `liveIsOld: true`, `liveIsNew: false`: the browser token was saved
  but the old env token remained live because env wins
  (`src/server/keys.ts:225-236`). That second case is conditional on an
  env-owned launch configuration; the false success is confirmed.
  **Fix (owner decisions 2026-12-29):** `completeIgnoroConnect` is now async and
  awaits `refreshIgnoroConnection()` (which returns its outcome) before emitting
  success — a 401 runs the existing recovery (key deleted, `ignoro-disconnected`)
  and returns an error; an unreachable proxy fails the connect with the token
  kept saved for a retry; success is reported only when the proxy answered. A
  launch environment that owns `IGNORO_API_KEY` is refused up front with a clear
  error (env wins at request time, so the browser token could never go live).
  The callback route awaits the async connect; tests updated in
  `tests/ignoro-auth.test.ts` (validation fetches asserted; new 401, unreachable,
  and env-owned cases).

- [ ] **A4 — Catalog caching and refresh can leave persistent stale model
  capabilities (High).** Three independent defects exist in
  `src/server/ignoro-provider.ts`:
  1. **Cache round-trip mismatch (`:131-159`).** Refresh writes normalized
     `contextWindow` / `maxTokens` / `input`; startup reads them with the wire
     parser expecting `context_length` / `max_output_tokens` /
     `input_modalities`. A two-process reproduction changed
     `256000 / 4096 / [text,image]` before restart into
     `128000 / 8192 / [text]` after restart, while the cache JSON retained the
     correct values.
  2. **Same-ID updates ignored (`:224-227`).** The fingerprint contains only
     credential, base URL and model IDs, omitting names, limits, reasoning,
     modalities and costs. A second refresh returned `updated` and wrote the
     new cache while runtime retained the old metadata. The reproduction changed
     `First name / 1000 / 100 / false / [text]` to
     `Second name / 2000 / 200 / true / [text,image]` in the cache, while runtime
     stayed at the First values.
  3. **Refresh cannot repair the degraded cache.** Because IDs are unchanged,
     the early return fires. A degraded restart followed by a successful
     same-ID refresh remained at `128000 / 8192 / [text]`. Restart alone reloads
     the same bad parser, so it does not repair the round-trip mismatch.

  Refreshes also have no generation check or serialization (`:185-211` and
  `src/server/model-policy.ts:53-80`). In a deferred-response reproduction, the
  newer request finished first; the older request finished last and replaced
  runtime and cache with the older catalog. Boot plus explicit POST can overlap.

- [ ] **A5 — Server reasoning policy is systematically overridden at chat
  creation (High under the stated owner rule).**
  `app/api/chats/route.ts:37-43` stamps new chats from the RAW strong slot;
  `src/core/settings-resolution.ts:152-159` ignores the chat model in standard
  mode but still prefers `chat.thinkingLevel` over the policy-overlaid level.
  A full route reproduction with raw slot `low` and cached policy `high`
  returned HTTP 200, policy strong `high`, chat stamp `low`, and final resolved
  conversation `low`. Ordinary chat creation can therefore defeat the site's
  reasoning choice.

  Related client paths remain unmigrated: hidden Shift+Tab handling and writes
  remain active at `components/model-picker.tsx:260-297`; only pills/menus are
  gated. The raw chat pin also feeds the pre-send guard at
  `components/chat.tsx:879` and context denominator at
  `components/stats-bar.tsx:114-130`, so a stale pin can block a chat even when
  the policy model is available or show the wrong context limit. Some tests
  explicitly expect chat-level precedence and stale-pin blocking. If those
  exceptions are intentional, they must be reconciled with `AGENTS.md`'s rule
  that BOTH model and reasoning are the site's decision.

- [ ] **A6 — UNPRICED discovered models are calculated and displayed as zero
  (High).** Unknown discovered models receive zero rates in
  `src/server/ignoro-provider.ts:131-145`. `src/server/pricing.ts:13-40`
  returns numeric zero and `components/usage-format.ts:21-25` renders it as
  **0 credits**, while the catalog DTO correctly projects `cost: null` /
  UNPRICED. A cached `subq-savant-1.4` reproduction returned `registered: true`,
  all-zero `modelCost`, and `callCost: 0`. This directly violates the owner's
  UNPRICED rule. Upstream's deleted `tests/pricing-native-parity.test.ts`
  contained the analogous assertion that a dynamic zero-rate placeholder must
  produce `callCost === null`; the fork deleted that safety net.

### 5.2 Additional confirmed weaknesses

- [ ] **A7 — `npm run debrand` is broken in both relevant directory states
  (Medium).** In `scripts/rebrand/debrand.mjs:66-98`:
  - When both `skills/learnharness` and `skills/ignoro` exist, `:85` refuses to
    rename, leaving the upstream directory behind.
  - When only `skills/learnharness` exists, rename happens BEFORE
    `git ls-files`; the index still names old, now-missing paths, so renamed
    files are skipped during rewriting.

  Both cases were reproduced in disposable Git fixtures. The second printed
  `[debrand] renamed skills/learnharness → skills/ignoro` followed by
  `[debrand] nothing to rewrite — already de-branded`, yet the new
  `skills/ignoro/SKILL.md` still contained `name: learnharness` and
  `LearnHarness` text.

- [ ] **A8 — Partial PDF catalogues can return blank pages and mark them as
  read (Medium).** Partial catalogues are persisted and accepted without
  rebuilding (`src/agent/subagents/pdf-catalogue.ts:140-190`,
  `src/agent/subagents/pdf-reader.ts:448-456`). Missing pages become
  `byPage.get(n) ?? ""` (`pdf-catalogue.ts:200-204`), while requested pages are
  added to `consulted` and `read` regardless (`pdf-reader.ts:283-291`). A
  three-page partial catalogue containing only page 1 returned a blank page 2
  for spec `2`, and blank pages 2/3 for `1-3` and `all`. The general summary
  warns `INDEX INCOMPLETE`, but extraction does not identify missing pages and
  explicit requests can be recorded as read without text.

  Separately, the researcher web-PDF path still calls full `pdfProbe` +
  `pdfInfo` triage without `pdfReadingDecision`
  (`src/agent/tools/pdf-read.ts:127-140`). That parser predates the fork; this
  is incomplete integration of the fork's mitigation, not a new upstream
  parser defect.

- [ ] **A9 — Dev and official Debian packages share package identity
  (Medium).** `electron-builder.dev.yml:8-24` changes product, appId,
  executable and artifact names, but not the package name derived from
  `package.json`'s `name: ignoro` field. Existing artifacts inspected read-only
  both had control `Package: ignoro`. This was an older existing dev artifact,
  not a fresh HEAD build, but it matches the current builder code path.
  Installing the dev `.deb` can replace or conflict with the official package
  instead of providing the documented side-by-side installation.

- [ ] **A10 — A no-key refresh erases the connection-expired explanation
  (Low/Medium).** No-key refreshes return `unchanged`
  (`src/server/ignoro-provider.ts:185-188`), and
  `refreshIgnoroConnection` clears the marker for both `updated` and
  `unchanged` (`src/server/ignoro-connection.ts:101-112`). Reproduction:
  `after401: true`, `afterNoKeyRefresh: false`. Sign-in remains reachable; the
  impact is loss of the intended explanation, not an authentication bypass.

- [ ] **A11 — Standard-mode setup and dormant Antigravity surfaces remain
  reachable in some builds (Medium/Conditional).**
  `components/setup-dialog.tsx:521-576` customizes only the keys body; the
  model/reasoning picker branch has no `standardMode` gate. An incomplete
  legacy profile with any `keyPresent` can still see model controls and Save.
  Antigravity is pinned off and its dedicated route is deleted, but
  dev/unrestricted settings still render its toggle and accept its settings
  section (`components/settings/keys-section.tsx:640-643`,
  `src/server/settings-body.ts:118-121,553`); the client can still call the
  deleted `/api/antigravity`. No provider activation was demonstrated while
  `antigravityEnabled()` remains pinned `false`.

- [ ] **A12 — The bearer token is placed in the callback URL (Medium hardening
  concern).** `app/api/auth/ignoro/callback/route.ts:52-54` reads the long-lived
  token from the query string, leaving it in browser history/address bar and
  potentially history sync. The response lacks `Referrer-Policy` and contains a
  same-origin `/` link; under the common default policy, that navigation can
  send the full token-bearing callback URL as `Referer`, exposing it to app or
  proxy logs. Actual log exposure is configuration-dependent; no third-party
  leak or auth bypass was found.

- [ ] **A13 — A settings read failure can be treated as first run and
  overwritten (Conditional).** `src/server/app-boot.ts:42-55` defines
  `firstRun` as `record === null`; `src/store/settings.ts:100-127` returns
  `null` for absent AND corrupt/unreadable settings;
  `app/api/settings/[section]/route.ts:72` substitutes `{version: 1}`. If a
  transient read failure is followed by a successful language-gate write, the
  old record can be replaced by a minimal repaired record, losing other
  preferences. The write deliberately installs a restricted file-access policy
  but does not preserve the unreadable record. No actual data loss was induced.

- [ ] **A14 — The plan CSS selector has no matching emitter (Low).**
  `app/globals.css:919` targets `svg[data-plan-svg]`, but the visible diagram at
  `components/plan-block.tsx:374-388` emits no `data-plan-svg`; only the probe
  has `data-plan-probe`. The fork replaced the old English-aria selector
  without adding the attribute. The visible plan loses
  `text-rendering: geometricPrecision`, potentially reintroducing label
  measurement/overlap problems. This is a static mismatch; no visual measurement
  was performed.

### 5.3 Owner decisions and documented latent issues

- **A2 reviewed and dismissed by the owner (2026-12-29).** Not a practical risk
  for the user base: exploitation requires a valid external provider key already
  on the machine plus a technical user or a prompt injection, and the repo is
  public AGPL anyway. Finding removed from §5.1; the ID is retired, not
  renumbered, so old references stay meaningful. The adjacent §5.3 URL-policy
  item below was left open on its own merits.

- [ ] **Decide the `query_sessions` default.** Fork comments and
  `docs/i18n-todo.md` say off until enabled, but the UI uses `?? true`
  (`components/settings/agent-section.tsx:913-923`),
  `TOOL_DEFAULT_ENABLED` contains only `demo: false`
  (`src/core/pending.ts:104-125`), and the agent enables memory when the toggle
  is not `false` (`src/agent/teacher-agent.ts:326-335`). Tests pin
  enabled-when-unset. If off was intended, this is a privacy-sensitive default
  bug; if on was intended, the fork documentation is wrong.

- [ ] **Decide whether unnamed background-role overrides may survive policy.**
  Roles are flattened before overlay and only explicitly named roles are
  replaced (`src/core/model-policy.ts:176-189`), so even slot-derived roles can
  retain stale models/reasoning. This is already documented in section 3;
  today's live policy names every role, making the case latent rather than a
  newly discovered active route.

- [ ] **Decide the side-question policy path.**
  `src/server/side-chat.ts:85,416-424` still resolves from raw settings rather
  than `effectiveSettings()`, allowing stale direct-provider routing. Section 3
  already records this as a separate conversation-side decision.

- [ ] **Harden proxy URL policy if desired.** Arbitrary non-loopback HTTP is
  accepted for `IGNORO_API_BASE_URL`; bearer tokens would be sent cleartext.
  Loopback HTTP is an intentional dev configuration, so this is conditional
  hardening, not a demonstrated default exposure.

- [ ] **Record whether plain-triple updater migration matters.** Semver ranks
  `0.9.3-ignoro.2` below plain `0.9.3`, and `allowDowngrade` is false, so a
  plain-`0.9.3` client would reject the suffixed update. No current Ignoro
  release is a plain triple and cross-product in-place migration is already
  unsupported; this is not a demonstrated current-user regression. The existing
  `0.8.0-ignoro.4` → `0.9.3-ignoro.2` path is semver-newer and is not affected.

- [ ] **Keep the documented mid-turn 401 limitation visible.** Recovery remains
  limited to boot/catalog refresh, as section 2a records; it was not counted as
  a newly discovered issue.

- [ ] **Review the remaining connect-state hardening notes.** Pending connect
  states store expiry but not the initiating origin; normal routes have desktop
  capability/same-origin gates, and no exploit was confirmed.
  `completeIgnoroConnect` also consumes state before token validation, which is
  an availability/UX concern only in the audit.

- [ ] **Reconcile external/BYOK usage display if fail-open routing is retained.**
  External usage is globally displayed using Ignoro's `CREDITS_PER_USD`, which
  can be misleading in dev or fail-open external routing. Standard-mode owner
  documentation says wallet credits are global, so this is a conditional
  inconsistency rather than a newly chosen behavior.

### 5.4 Test and generated-file hygiene

- [ ] **Fix the reasoning test fixtures.** `tests/fork-fixtures.ts:65-68` and
  `tests/side-chat-delivery.test.ts:49-52` write `reasoning` instead of
  `thinkingLevel`; sanitization silently drops it, so tests intending to pin
  reasoning can give false confidence.

- [ ] **Review deleted safety coverage from commit `52f44487`.** It deleted
  `tests/pricing-native-parity.test.ts` (64 lines, including tier boundaries and
  the zero-placeholder guard), `tests/context-usage.test.ts` (88 lines), and
  twelve Antigravity test files. `tests/community-plugin-catalog.test.ts` lost
  1,337 lines, including staged rollback, crash recovery, symlink/partial
  publication and update-race coverage while much of the machinery remains.
  `tests/startup-messages.test.ts` lost version-gating cases while version
  gating remains implemented. These are coverage findings, not proof of current
  exploits.

- [ ] **Remove/ignore the tracked Python bytecode.**
  `tests/skills/__pycache__/test_data_helpers.cpython-310.pyc` is tracked (added
  in `90aa173c`), and `.gitignore` lacks `pyc`/`__pycache__`. On this machine's
  Python 3.10.8 its header timestamp `1796640835` and size `8729` exactly match
  the source, so it is a valid cache Python may load. It was NOT executed or
  decoded during the audit.

- [ ] **Regenerate local plugin SDK state before relying on it.** Fresh plugin
  API generation matched tracked `docs/plugin-api`, but all five ignored local
  `.sdk` copies differed from fresh output. This is a local
  generated-state/reproducibility issue, not proof that stale SDK files shipped.

### 5.5 Upstream-inherited issues and negative results

- **Inherited, not fork-introduced:** the PDF `specNumbers` defect for the `all`
  sentinel is byte-identical upstream: `Infinity` becomes `NaN`, and the render
  cap turns the all-pages request into only the cap page.
- **Already documented:** section 4's whole-file open memory, reader
  iteration/wall clock and cache eviction remain known work; they were not
  recounted as new findings. Unsigned macOS builds, disabled install-on-quit,
  the empty community feed and documented localization debt are owner decisions.
- **No new runtime LearnHarness telemetry endpoint was found.** No community
  feed is configured; the catalog refuses before fetching. Licence attribution,
  developer docs, history and retained lowercase identifiers are documented
  exceptions, not leaks.
- **No auth callback matcher bypass was found.** The exact exemption was tested
  against dot segments, encoded slashes, double encoding and extra path
  components.
- **Desktop hardening remains intact in the reviewed paths.**
  `contextIsolation`/`sandbox`/`nodeIntegration` hardening remains, and the
  updater dev gate works for a correctly stamped Ignoro Dev build.

### 5.6 Audit verification and limits

- [x] Full `npm test` completed with exit 0: **6,688 tests, 772 suites, 6,684
  passed, 0 failed, 0 cancelled, 4 skipped, 0 todo**; duration
  `143395.048005 ms`. Typecheck and lint also exited 0. Focused policy/auth
  tests passed 55/55. `git diff --check upstream/main..HEAD` was clean before
  this documentation edit.
- [x] The working tree was clean before this documentation edit. No source
  files were changed during the audit.
- [x] No real proxy was contacted, no external inference request was sent, and
  no production build/package, Electron launch or dev server was started. The
  original LearnHarness installation and its data were not accessed or modified;
  `ignoro-billing` was untouched.
- [x] Existing `.deb` artifacts were inspected only for package metadata; they
  were not treated as proof of a fresh HEAD build.
- [ ] **Remaining verification limits:** no live penetration test, visual or
  keyboard click-through, or real previous-profile read was performed. Keyboard
  and CSS findings are static unless a reproduction is explicitly described.
  Mapping all 339 changed files and running six specialist reviews is not proof
  that every upstream-inherited line is safe. Some child reviews were static or
  had shell access denied; the main session independently reproduced the
  strongest findings with temporary directories and synthetic paths. The green
  suite does not disprove these findings; several tests miss the relevant path
  or explicitly pin the contradictory behavior.

## 6. UX suggestions (2026-12-29 session) — proposals, not yet owner-decided

Offered after the A1/A3 fixes; none of these is approved work yet — each needs
an owner decision before implementation.

- [x] **Focus the app window on `ignoro-connected` (auto-return after sign-in)
  — IMPLEMENTED in `e8c2ba6b` (2026-12-29).** The browser currently ends on a
  static page telling the user to close the tab and return manually. The event
  bus already emits `ignoro-connected`; the window could focus itself on it.
  Small change, first-impression win. **Shipped shape:** new `lh:focus-window`
  IPC (main.cjs, same sender rule as the update channels; minimized windows are
  restored, then shown and focused), exposed as `window.lh.focusWindow()` in
  preload.cjs, called from the existing `ignoro-connected` subscription in
  server-events.tsx with optional chaining (no-op in web mode). vm test in
  tests/automatic-updates.test.ts covers untrusted senders, minimize-restore,
  and closed-window revocation. Follow-up `5d666d10`: the two deliberate
  preload-surface pins (tests/desktop-platform.test.ts,
  tests/file-path-preload.test.ts) gained the `focusWindow` key — the full
  suite caught them, targeted re-run 71/71, final full suite 6689 pass /
  0 fail / 4 skipped.

- [ ] **"Checking connection…" state during connect validation.** Since the A3
  fix (`090f0f7f`), connect awaits the proxy (up to ~20 s worst case). The setup
  dialog could show a verifying state instead of leaving the click unanswered.

- [ ] **Update-banner snooze ("remind me in N days").** After `0.9.3-ignoro.2`,
  dismissing the banner lasts one window session — it returns every launch
  (§2b). A snooze keeps the Restart-only install ruling while reducing nagging;
  §2b floats "a prompt on quit" as the alternative follow-up.

- [ ] **Italian for the browser-facing callback page (and the new A3 errors).**
  The loopback callback success/failure page is English HTML shown to an
  Italian audience; the localization ruling excludes server *error strings*, so
  this needs an explicit owner ruling on scope before any translation.

- [ ] **Isolate the PDF pipeline in a capped sidecar process.** The 103 MiB scan
  (§4) SIGKILLed the whole server, taking the chat down with it. If §4's options
  don't already cover it, a memory-capped sidecar means a runaway document can
  never kill the app.
