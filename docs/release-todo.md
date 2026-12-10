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

Status 2026-12-08: the first `v0.8.0-ignoro.1` attempt (run 48180983005) got
six assets of the way — gates green, draft created, windows and linux packaged
and uploaded — then `Package (mac-arm64)` queued ~15 minutes and GitHub
auto-cancelled it with the annotation "The job was not acquired by Runner of
type hosted even after multiple attempts" (plus the notice that arm64 runners
"may experience longer queue times" due to capacity). One `rerun --failed`
bought a fresh ~15-minute window and lost the same lottery; the owner then
stopped the loop for the night (the run is cancelled; the draft and its 6
assets survive). The same day upstream's identical `macos-26` jobs DID get
runners (21:09 and 22:39 UTC), so the pool is intermittently healthy — a
queue lottery, not a fork-specific block.

The retry loop (restart it — owner plan 2026-12-08, stopped for the night):

Status 2026-12-10: the loop is running again. Attempts 2 and 3 of the day
lost the same lottery (queue ~15 min, no runner, auto-cancel); attempt 4 is
queued and a 20-minute cron loop in the owner's Vibe session re-runs only
the failed mac job after each loss. The tag, the draft and its 6
windows/linux assets are untouched.

1. The tag `v0.8.0-ignoro.1` is pushed and the draft already holds the 6
   windows/linux assets. Do NOT re-push the tag or touch the draft.
2. Re-run only the failed mac job — each invocation is a fresh, free
   ~15-minute queue window:
   `gh run rerun 48180983005 -R FreshMedlar/Ignoro --failed`
   If GitHub refuses because the run is cancelled, re-run all jobs instead
   (safe, slower: gates re-check and windows/linux re-upload their
   same-named assets into the same draft):
   `gh run rerun 48180983005 -R FreshMedlar/Ignoro`
3. Repeat every ~20 minutes (the Vibe session babysat this with a 20-minute
   cron loop); off-peak hours queue better.
4. When a runner picks it up: ~20–40 minutes of build (Apple's notarization
   queue can stretch it; the job timeout is 180 min), mac uploads its five
   assets — dmg, updater zip, their blockmaps, `latest-mac.yml` — making the
   draft hold 11, and `Verify draft release` runs the 11-asset + feed check
   automatically. The mac build itself is unproven until that first success.
5. Green run → the human steps in §4 below.
6. If days of retries keep losing: GitHub support (the annotation pair above
   is the evidence), or revisit the alternatives the owner has not chosen —
   a paid larger `macos-26` runner (billed per minute even on public repos;
   needs billing, a `runs-on` edit and a re-tag), or dropping the layered
   icon so packaging can run on the big `macos-15` arm64 pool
   (`.github/workflows/release.yml` records why `macos-26` is pinned).

While the mac job is unresolved the workflow fails and `Verify draft release`
never runs, so no release can be published. A locally built Linux AppImage is
installed on the owner's machine in the meantime (see `docs/todo.md` §5), so
"no published release" must not be read as "no Ignoro build exists here".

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
- Tags: ours are `v<upstream version>-ignoro.<n>` — `v0.8.0-ignoro.1` is
  pushed (run 48180983005); `v0.7.1` was retired and deleted with its draft.
  Upstream's own tags (including `v0.8.0`) live in the local clone so we can
  merge by tag; they are not fork releases.
- Release notifications: only the app's own startup check. Nothing else
  announces a release, and the upstream Discord feed that arrived with the
  merge was deleted (`discord-progress.yml` only ever ran in upstream's repo).
