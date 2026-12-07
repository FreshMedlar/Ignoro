# Release TODO — FreshMedlar/Ignoro fork

Everything needed to ship desktop releases from this fork, in order.
(The permanent release process lives in `AGENTS.md` and
`docs/desktop-release.md`; this file is the one-time fork-setup backlog.)

## 1. Actions allowlist policy — RESOLVED and verified (2026-12-07)

`GET /repos/FreshMedlar/Ignoro/actions/permissions` now returns
`{"enabled":true,"allowed_actions":"all"}` (the `selected-actions` endpoint
answers 409 "All actions and workflows are allowed"). `startup_failure` runs are
gone: the 2026-12-04 runs execute real jobs.

## 2. The macOS job never gets a runner — open

Windows and Linux build. `Package (mac-arm64)` is the blocker, and it is **not
a build failure**: the job is cancelled with `runner_name: ""` and an empty
`steps` array, i.e. GitHub never assigned a runner, so there is no log to read.

Evidence (fetched with `gh`, 2026-12-07 — pass `-R FreshMedlar/Ignoro`:
a bare `gh run list` in this clone resolves to *upstream's* repo, so its runs
are not evidence about the fork):

| | fork (`FreshMedlar/Ignoro`) | upstream (`amosblomqvist/learnharness`) |
|---|---|---|
| label | `macos-26` | `macos-26` |
| runner | *(none assigned)* | `GitHub Actions 1000001489` |
| steps | 0 | 22 |
| conclusion | cancelled after ~15 min | success (`v0.8.0`, twice) |
| repo visibility | public | public |

Same workflow file, same label, same Xcode step (`maxim-lobanov/setup-xcode@v1`,
`xcode-version: latest-stable`), so the configuration is not the fault — the
fork simply got no macOS capacity on 2026-12-04. Both attempts that evening
queued and were dropped identically.

Status 2026-12-07 (later): `package.json` is now `0.8.0-ignoro.1` and the Linux
artifacts were built and exercised locally —
`dist/Ignoro-0.8.0-ignoro.1-x86_64.AppImage` boots, starts its server on a
loopback port and opens its window, with data under `~/.config/Ignoro/data`. The
updater at the new version reports `No published versions on GitHub`, which is
correct while only a draft exists. Nothing is published, so nothing updates.

Next step: re-run the macOS job (Re-run failed jobs on the `v0.7.1` "Desktop
release" run) and watch whether a runner is assigned before it is cancelled. If
it queues again, check `githubstatus.com` history and GitHub support; the
build itself is untested and unproven either way.

While the mac job is unresolved the workflow fails and `Verify draft release`
never runs, so no release can be published — this is also why no Ignoro build
is installed on the owner's machine.

## 3. Official macOS releases (signing + notarization)

Not required to ship — Windows/Linux are unaffected and macOS builds run
unsigned — but required for a Gatekeeper-friendly, auto-updating mac app.

1. Join the [Apple Developer Program](https://developer.apple.com/programs)
   ($99 USD/year, individual or organization).
2. Create a **Developer ID Application** certificate:
   Xcode → Settings → Accounts → team → Manage Certificates → + →
   Developer ID Application. (Developer ID is for distribution outside the
   App Store, which is how this app ships.)
3. Export the certificate as a `.p12` with a password of your choosing, then
   add five secrets under
   **Settings → Secrets and variables → Actions**:

   | Secret | Value |
   |---|---|
   | `MAC_CSC_LINK` | base64 of the `.p12` (`base64 -i cert.p12 \| pbcopy`) |
   | `MAC_CSC_KEY_PASSWORD` | the `.p12` export password |
   | `APPLE_ID` | your Apple ID email |
   | `APPLE_APP_SPECIFIC_PASSWORD` | app-specific password from [appleid.apple.com](https://appleid.apple.com) → Sign-In and Security |
   | `APPLE_TEAM_ID` | 10-character Team ID (developer.apple.com → Membership) |

4. That's all — the release workflow auto-detects the five secrets and runs
   the signed + notarized path (hardened runtime and entitlements are
   already configured in `electron-builder.yml`). No workflow edits needed.
5. Apple's notarization queue can take ~2 hours; a long-running mac job in
   CI is normal (see `AGENTS.md`).

## 4. After a green run — human-only (per `AGENTS.md`)

1. Review the draft release, write release notes, click **Publish**
   (drafts are invisible to users and to the auto-updater).
2. Test-install the artifacts (e.g. the Linux AppImage) before calling it
   done.
3. Keep the repo **public** — the auto-update feed is downloaded
   anonymously from GitHub Releases.

## Notes

- macOS auto-update (electron-updater/Squirrel.Mac) is only meaningful with
  signed builds; unsigned mac users must right-click → Open.
- Linux: only the **AppImage** auto-updates; `.deb` installs must be
  reinstalled manually.
- Never change `appId`/product name — it breaks in-place auto-updates.
- Tags: ours are `v<upstream version>-ignoro.<n>` — the next one is
  `v0.8.0-ignoro.1`. The fork carries no tags at all now: `v0.7.1` was retired
  and deleted with its draft. Upstream's own tags (including `v0.8.0`) live in
  the local clone so we can merge by tag; they are not fork releases.
- Release notifications: only the app's own startup check. Nothing else
  announces a release, and the upstream Discord feed that arrived with the
  merge was deleted (`discord-progress.yml` only ever ran in upstream's repo).
