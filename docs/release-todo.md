# Release TODO — FreshMedlar/Ignoro fork

Everything needed to ship desktop releases from this fork, in order.
(The permanent release process lives in `AGENTS.md` and
`docs/desktop-release.md`; this file is the one-time fork-setup backlog.)

## 1. Fix the Actions allowlist policy — BLOCKING (root cause of `startup_failure`)

**Settings → Actions → General → Action permissions**

**STILL OPEN as of 2026-12-04.** The fork allows only "FreshMedlar actions
and reusable workflows", but every workflow references actions owned by
others, so all runs — CI and release alike — die at startup with zero jobs.
Observed on 2026-11-30 and again on 2026-12-04: the CI run for `main`
(`ea2096de`, the i18n merge) failed as `startup_failure` with no jobs.
Nothing below step 1 can be verified until this is changed.

Actions used by `.github/workflows/*.yml`:

- `actions/checkout`
- `actions/setup-node`
- `actions/github-script`
- `actions/upload-artifact`
- `maxim-lobanov/setup-xcode` (macOS job only)

Fix (either):

- **Recommended:** switch to "Allow all actions and reusable workflows", or
- Keep the restriction and add allowlist entries for `actions/*` and
  `maxim-lobanov/setup-xcode`.

After changing, re-trigger the release: the `v0.8.0` tag must be deleted and
re-pushed (it currently points at the fixed workflow commit, so a plain
re-push works; ask the agent to do it). Note the tag sits on `8395f0ca`,
**one commit behind `main`** (`ea2096de`) — worth re-pointing it at current
`main` while you are re-pushing, so the artifacts match the released tree:

```bash
git tag -f v0.8.0 main && git push origin :refs/tags/v0.8.0 && git push origin v0.8.0
```

Also re-push `main` (or touch it) so the CI workflow fires again — the run
is what proves the policy change worked.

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
