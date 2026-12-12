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
