# Open work — Ignoro

The single list of what is left. The per-release procedure is
[release-runbook.md](release-runbook.md); localization conventions and the one
remaining Italian click-through are [i18n-todo.md](i18n-todo.md); process rules
are `AGENTS.md`.

State: **shipped.** `v0.8.0-ignoro.4` is the published release (2026-12-12
14:19 UTC, 11 assets, macOS unsigned, marked Latest); the site's three page
files and its live `/download` point at it. Upstream merges are closed — see
`AGENTS.md`.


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

### 2b. Owed — `v0.8.0-ignoro.5`, a downloaded update installs only on Restart

electron-updater's `autoInstallOnAppQuit` defaults to **true**, and with
`autoDownload` on that made quitting replace the running app: owner-found on
2026-12-12, closing `.3` swapped its AppImage for the `.4` one with no click
(the version is part of the filename, so the file is replaced under the new
name and `.desktop` entries are repointed). It is now `false` — the banner's
Restart, or the Settings row, is the only install path — and the EN/IT copy that
promised "installs when you quit" moved with it.

**Nothing is released with this fix yet**, so every installed build still
installs on quit: `.3` and `.4` users drift forward automatically, and only the
build that carries the fix starts asking. Shipping it is the ordinary checklist
with a fresh `v0.8.0-ignoro.5` tag (never a re-tag of a published one).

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
