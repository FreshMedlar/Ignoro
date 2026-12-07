# Release TODO — FreshMedlar/Ignoro fork

Everything needed to ship desktop releases from this fork, in order.
(The permanent release process lives in `AGENTS.md` and
`docs/desktop-release.md`; this file is the one-time fork-setup backlog.)

## 1. Actions allowlist policy — RESOLVED (owner, 2026-12-07)

The fork now allows all actions and reusable workflows, so runs no longer die
as `startup_failure` with zero jobs. Confirmed by the runs of 2026-12-04 after
the change: `Release gates`, `Prepare one draft`, `Package (windows-x64)` and
`Package (linux-x64)` all succeed. Nothing below needs re-verifying for that
reason; re-trigger a run by pushing `main` or re-pushing a tag.

## 2. Watch the run go green

Status 2026-12-07: **no releases exist yet** — drafts included — so there is
nothing to review or publish. Windows and Linux build; the macOS job is the
open problem and is why no Ignoro build is installed on the owner's machine:

- `Package (mac-arm64)` on `macos-26` was **cancelled** (queued, then dropped)
  rather than failing a step. The public API shows the job starting at
  18:16:19Z and ending cancelled at 18:31:21Z with no step ever reported,
  which points at the runner/Xcode provisioning path (`macos-26` label,
  `maxim-lobanov/setup-xcode@v1` with `xcode-version: latest-stable`), not at
  the build itself. Diagnosing further needs the job log, which requires an
  authenticated `gh` (not installed here) or the Actions UI.
- The mac job publishes **unsigned** when the five Apple secrets are absent —
  that fallback is deliberate (`release.yml`), so a missing certificate is not
  the cause of the cancellation.
- Windows/Linux assets are produced but the workflow run as a whole fails
  while the mac job is unresolved, and the draft is only verified once all 11
  assets exist.

## 2. Watch the run go green

Status 2026-12-04: **no releases exist yet** — drafts included (checked via
the GitHub API), so there is nothing to review or publish. The tag exists,
the workflow has never produced assets.

- CI run for `main` (typecheck + tests + lint) and the "Desktop release" run
  for the tag should both start now.
- Expect the release to produce a **draft** GitHub release with 11 assets
  (mac dmg + zip + blockmaps + `latest-mac.yml`, win exe + blockmap +
  `latest.yml`, linux AppImage + deb + `latest-linux.yml`).
- macOS will build **unsigned** (warning in the log) until step 3 is done.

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
- Tags: ours are `v<upstream version>-ignoro.<n>` (`v0.8.0-ignoro.1`). The
  `v0.8.0` tag now in this repo is upstream's, fetched so we can merge by tag —
  it is not a fork release and must not be published as one.
- Release notifications: only the app's own startup check. Nothing else
  announces a release, and the upstream Discord feed that arrived with the
  merge was deleted (`discord-progress.yml` only ever ran in upstream's repo).
