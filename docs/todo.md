# Open work — Ignoro

The single list of what is left. The per-release procedure is
[release-runbook.md](release-runbook.md); localization conventions and the one
remaining Italian click-through are [i18n-todo.md](i18n-todo.md); process rules
are `AGENTS.md`.

State: **the 0.9.3 merge is on `main`; the release is not cut yet.**
`v0.8.0-ignoro.4` is still the published release (2026-12-12 14:19 UTC, 11
assets, macOS unsigned, marked Latest) and the site's three page files and its
live `/download` point at it. `v0.8.0-ignoro.5` exists only as an **unpublished
draft** (run from 2026-12-22 16:02 UTC, mac job short of arm64 runners) — it
never shipped and is superseded.

`main` carries the upstream **0.9.0–0.9.3** merge on the `0.9.3` triple (97
upstream commits, typecheck/lint/`npm test` green: 6688 tests, 4 skipped, 0
failing). The sync is open again — see `AGENTS.md` → *Upstream merges*.

**Release in flight: `v0.9.3-ignoro.2`** (run from 2026-12-22 19:10 UTC), which
supersedes the `.5` draft. `0.9.3-ignoro.1` was tagged and then deleted before
shipping: every packaging job died in `node scripts/build-server.mjs` with
`REFUSING: … unexpected repository entry: tests`, because the 0.9.3 trace
dragged three `tests/fixtures/` JSONs into the standalone root. Fixed in
`c39dd0d1` by excluding `tests/**/*` from the trace — the fix the guard itself
points at. Anything that widens the trace again shows up as that same refusal,
which is why the guard was not taught to prune `tests`.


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
