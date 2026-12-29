# Release runbook — cutting an Ignoro desktop release

Agent-facing, step by step. The short reminder list of steps the **human** must
perform is *Release checklist* in `AGENTS.md`; this file is the operational
detail, including the parts that happen outside this repo. Read it before the
first command of a release, and keep it current when a release teaches you
something new.

## 0. Numbering

`<upstream version>-ignoro.<n>` — e.g. `0.9.3-ignoro.1`. The triple names the
last upstream release this fork descends from and moves only when a merge moves
it (`0.8.0` → `0.9.3` on 2026-12-22); the counter is ours and restarts under a
new triple. Never reuse a number; never tag a bare upstream version. The suffix
is a semver prerelease on purpose: compatibility reads the numeric triple
(`appVersionTriple`), while plugin manifests stay strictly `x.y.z`. Do not
"fix" that by making `0.9.3-ignoro.1` mean less than `0.9.3`.

## 1. Before touching the tree

- Clean tree, or only the changes this release intends — the tag must land on a
  commit you can point at.
- Node 26, `npm ci` (or `npm install`), `npm run plugins:setup`.
- Each check on its own line, checking `$?`:

  ```sh
  npm run typecheck
  npm test
  ( cd tests/skills && python3 -m unittest discover -s . -p 'test_*.py' )
  ```

- Never pipe a build or a test run through `tail`/`head`: the pipeline's exit
  status becomes the pager's, and a broken build has shipped into an AppImage
  that way. Redirect to a log and grep the summary instead.
- Local packaging, if you want an installer before the tag — the three CI steps:
  `npm run build`, then `node scripts/build-server.mjs`, then
  `npx electron-builder --linux --x64 --publish never`. Verify the fix is
  present in the artifact (grep the packaged `src/` or the compiled chunks)
  before calling the build good. `docs/desktop-release.md` has the full
  pipeline reference.

## 2. Version and commit

1. Set `version` in `package.json` to the release name itself —
   `0.9.3-ignoro.1`, suffix included.
2. Commit as `release: prepare <version>`.
3. Push `main`.

## 3. Tag

Push an **annotated** tag `v<version>` (so `v0.9.3-ignoro.1`). CI hard-fails if
the tag is not exactly `v` + `package.json` version. The tag triggers the
**Desktop release** workflow; a branch push does not.

## 4. Watch the run

- Quality gates first, then three builds: mac (`macos-26`, arm64), Windows
  (`windows-2025`), Linux (`ubuntu-24.04`).
- Everything lands in **one draft release**, and the `Verify draft release` job
  expects **11 assets**.
- The macOS notarization queue can take ~2 hours; a long mac job is normal.
  When unsigned, the mac job instead waits on arm64 runner capacity — retries
  are normal and not a code problem.
- **A re-run replays the tagged commit's workflow file.** A workflow fix
  therefore needs a new tag; re-running the old one changes nothing.
- When the arm64 queue is what stalled the run, restart **only the mac job** —
  never re-tag to retry it:
  `gh run rerun <run-id> -R FreshMedlar/Ignoro --job <mac-job-id>`.
  Always pass `-R FreshMedlar/Ignoro`: this clone also has the `upstream`
  remote, and bare `gh` commands resolve to it, so an unpinned `gh run`,
  `gh secret` or `gh workflow` command acts on upstream's repo instead of ours.
- How the arm64 queue failure surfaces: the run is marked **failure** while the
  mac job itself reads `cancelled`, annotated `The job was not acquired by
  Runner of type hosted even after multiple attempts`. Read the job list
  before blaming the code — gates and the other platforms staying green is
  what identifies it as capacity, not a code problem.
- For installers without a draft release, the **Desktop build** workflow does
  the same three platform builds, unsigned, artifacts kept 7 days, and never
  publishes:
  `gh workflow run "Desktop build" -R FreshMedlar/Ignoro -f platform=mac`
  (`platform` is `all` by default, or `mac`/`windows`/`linux`).

## 5. Human-only: publish

Remind the owner, do not do these yourself:

- Review the draft, write the release notes, click **Publish**. Drafts are
  invisible to users *and* to the auto-updater, so nothing ships until this.
- Test-install the artifacts (e.g. the Linux AppImage) before calling it done.
- The repo must stay **public**: the update feed is downloaded anonymously from
  GitHub Releases.

## 6. The site — `ignoro-billing`, not this repo

Every release updates the download pages there, because both the tag and the
asset filenames embed the version. **Three files carry it twice each**:
`static/download.html`, plus the fallback links in `install-windows.html` and
`install-macos.html`.

- Point each button at `/releases/download/v<version>/<asset>`.
- Run that repo's checks: `tests/test_download_pages.py` fails if a button stops
  pointing at a `/releases/download/` asset.
- Confirm `/download` serves the new buttons, that `releases/latest` answers
  `draft: false` with 11 assets, and that each linked URL answers 200 with the
  byte size the release lists.
- That repo's `docs/ops/open-steps.md` is the checklist of record; read its
  `AGENTS.md` before editing it.

## 7. Afterwards

- On Linux, only the **AppImage** self-updates. The filename changes, because
  the version is part of it: electron-updater deletes the running AppImage and
  moves the downloaded one into the same folder under its own name, then emits
  `appimage-filename-updated` so the shell can repoint `.desktop` entries
  (`electron/main.cjs`). A pinned launcher that is not a `.desktop` entry the
  shell can rewrite must be updated by hand. `.deb` users reinstall manually.
- **The update installs only when the user clicks Restart in the banner**
  (`autoInstallOnAppQuit` is false, owner ruling 2026-12-12). A downloaded
  update otherwise waits, unused; quitting the app never replaces it.
- macOS and Windows auto-update; an unsigned macOS build does not — Electron
  refuses, so mac users re-download until signing is done (`docs/todo.md` §1).
- To abandon a release, delete the draft **and** remember the tag survives it;
  deleting tags is destructive and waits for the owner's explicit OK.
- Changing `appId` or the product name breaks in-place auto-updates: existing
  users then need a fresh install.
- The only update notification is the app's own startup check (`checkForUpdates`
  in `electron/main.cjs`, packaged builds only). Never add a bot, webhook or
  workflow that announces releases elsewhere, and never point one upstream.

## Traps, collected

- **An absent Apple secret is exported as an empty string**, electron-builder's
  `getCscLink()` skips only null/undefined, so `CSC_LINK=""` is read as a
  certificate path and the mac job dies with `⨯ …/Ignoro not a file`. The
  workflow unsets the five variables on the unsigned path — effective only on a
  new tag (see §4).
- **`npm run build | tail -3` exits 0** even when the build failed, and the
  previous `.next` gets packaged. This shipped a broken server bundle once.
- **A suffixed version split on `.` yields `NaN`**, so anything comparing
  versions must use `appVersionTriple`/`compareCommunityVersions`, never raw
  string comparison.
- **`electron/main.cjs` must keep `allowPrerelease = true`**: electron-updater
  would otherwise only offer a prerelease to clients already on one, and every
  Ignoro release is a prerelease. `tests/automatic-updates.test.ts` pins it.
- **The mac installer is `--mac --arm64` only**; there is no Intel build.
- **`0.8.0-ignoro.3` cannot recover from a rotated token** (fixed in `b7defc05`,
  shipped in `v0.8.0-ignoro.4`). A profile token is replaced by any connect, by the
  dashboard's "Reset app connection", or cleared outright by a password reset. The
  proxy then answers 401 `invalid_token`, and a `.3` build reports "pickers"
  because a dead key still counts as present — so the sign-in screen never returns
  and a restart changes nothing. On `.3` the by-hand recovery is the only one:
  quit the app, delete `IGNORO_API_KEY` from `~/.config/Ignoro/auth.json`, reopen,
  sign in. **Never suggest "Reset app connection" to a `.3` user**: on that build
  it causes the dead end instead of clearing it. A `.3` user reaches `.4` without
  clicking anything — that build installed a downloaded update on quit — so asking
  them to restart and quit once is enough.
