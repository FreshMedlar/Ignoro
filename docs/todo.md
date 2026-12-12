# Open work — Ignoro

The single list of what is left. The per-release procedure is
[release-runbook.md](release-runbook.md); localization conventions and the one
remaining Italian click-through are [i18n-todo.md](i18n-todo.md); process rules
are `AGENTS.md`.

State: **shipped.** `v0.8.0-ignoro.3` is the published release (11 assets, macOS
unsigned) and the earlier drafts are deleted. Upstream merges are closed — see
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

## 2. The token-recovery fix ships only with a new release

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

**Nothing is released yet** — `v0.8.0-ignoro.3` predates it. Shipping it is the
ordinary checklist with a fresh `v0.8.0-ignoro.4` tag (never a re-tag of a
published one); see `release-runbook.md`. Until then an affected user recovers by
hand: quit the app, delete `IGNORO_API_KEY` from `~/.config/Ignoro/auth.json`,
reopen and sign in again.

No release is being prepared for this yet (owner, 2026-12-12), so the exposure is
a support question rather than code: the two things that trigger it are "Reset app
connection" in the dashboard and a password reset, plus signing the app in on a
second device. The one user on `0.8.0-ignoro.3` has a single profile and a single
device, so nothing is at risk unless one of those happens — which is why the
runbook's trap list now says never to suggest the reset button to a `.3` user.

Deliberately not covered: a token refused *mid-turn* still shows the proxy's JSON
in the chat error, because recovery runs at the next catalog refresh (app start,
or the models route), not inside the failing request.
