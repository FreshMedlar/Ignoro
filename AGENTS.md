<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

> **Companion repo — read it too:** `~/Projects/ignoro-billing` (billing proxy,
> accounts, site/download pages). Before any work that touches it — releases,
> credits, site updates, model policy — read its `AGENTS.md`
> (`~/Projects/ignoro-billing/AGENTS.md`). Details in *The companion repo* below.

# What this app is

Ignoro is a clone of LearnHarness with the owner's own modifications. It must
not send anything back to LearnHarness in any way — no telemetry, no reporting,
no requests to upstream services, repositories or docs — while respecting the
licence (AGPL-3.0: original notices and attribution stay). The app is called
Ignoro everywhere: product name, `appId`, window title, data directories, docs
and shipped UI. The LearnHarness name survives only in licence attribution, in
the fork's history, and in the original LearnHarness installation described
below. Do not add or leave any link, endpoint or default that points a user at
LearnHarness; say so instead of working around it.

# The companion repo — ignoro-billing (not this project)

`~/Projects/ignoro-billing` is the other half of the product: a separate,
non-AGPL repo holding the hosted billing & token proxy at
`api.magistro.education` (FastAPI + Stripe EUR + SQLite behind Caddy; GitHub
`FreshMedlar/ignoro-billing`; deployed by rsync to `/opt/ignoro-billing` on
the VPS, never from this repo). It owns accounts, profile wallets, credit
packs, referral codes and the `/app` dashboard, and — since 2026-12-09 — which
models the app runs (see *Server-steered models* below). This harness talks to
it as an OpenAI-compatible client (`IGNORO_API_KEY` / `IGNORO_API_BASE_URL`, the
loopback connect flow in `src/server/ignoro-auth.ts`, plus the two read-only
catalog/policy GETs described below). Anything about
payments, packs, balances, wallets or login behavior is changed there, never
here — read its own `AGENTS.md` before touching it. Usage estimates (stats
bar, activity dock, graph pill) display in wallet credits: `CREDITS_PER_USD`
in `components/usage-format.ts` = the proxy's `USD_TO_EUR_RATE` ×
`PRICE_MULTIPLIER` × 100,000 credits/€, and the ignoro model seeds in
`src/server/ignoro-provider.ts` mirror the proxy's per-model upstream rates —
a margin or price change there is a display change here; change them together.

# Server-steered models (owner decision, 2026-12-09)

Standard mode shows NO model surface at all: no model pill, no thinking
control, no Strong/Cheap/Vision slots, no provider list and no key editor. A
user signs in, opens the app and types. Which model runs is the proxy's
decision, asked at startup:

- `GET <IGNORO_API_BASE_URL>/v1/model-policy` (Bearer `IGNORO_API_KEY`)
  returns `{"version": 1, "models": [...]}` — an ORDERED preference list, free
  models first — plus, additively, optional `slots` and `roles` maps that name
  a `{model, reasoning}` pair per capability tier (`strong`, `cheap`, `vision`)
  and per background role (`researcher, demoBuilder, visualMaker, extractor,
  auditor, sideQuestion`). The same version 1 carries both: the additions are
  optional, so an older harness reads `models` and ignores the rest. The first
  entry the proxy can actually serve runs the strong/cheap/vision slots and
  every background role. Order IS the policy; changing routing is a server
  edit, never an app release.
- **The model AND the reasoning level are the site's decision** (owner ruling,
  2026-12-10). The proxy's dashboard gains an admin section that sets both per
  tier and per role; `withPolicy` applies them. A tier/role the policy leaves
  alone still gets the ordered list's first servable model, and keeps the
  record's own level — the connect-time default — because the overlay must
  never drop a level: a slot that names a model but no level resolves to the
  baked `DEFAULT_THINKING_ORDER`, i.e. `medium`, which silently outranks the
  default the app itself wrote. `cacheRetention` rides along for the same
  reason. An unusable field (unknown model id, invalid level, unknown role
  name) is dropped field by field — never a reason to refuse the whole policy.
- Resolution chain: policy → cached `data/model-policy.json` → the compiled
  fallback `deepseek-v4-1-flash-1017` → nothing (the existing 503
  `models_not_configured` refusal). Never a phantom default. The fallback is the
  **EU relay**, not `deepseek-flash`: a policy that never arrives must not
  silently route a user to the China-hosted provider (owner, 2026-12-12). The
  same reasoning moved `STANDARD_IGNORO_SLOT_DEFAULTS` to the relay id, and the
  proxy's own built-in default list to the same order. Nothing runs before
  sign-in: with no key the `ignoro` provider is not registered at all, so the
  setup screen is the only state and there is no "default model" to be wrong —
  the seeded slots take effect once the connect callback has validated the key
  against the service (audit A3 fix, 2026-12-29: connect reports success only
  when the proxy answered; a refused token is deleted, an unreachable proxy
  fails the connect with the token kept for retry). The
  proxy backs the id up independently: it serves `deepseek-v4-1-flash-1017` only
  from its Mistral pool, so a relay-id request cannot fail over to DeepSeek
  direct even if this app asked for one.
- Conversations run the policy too (owner decision, 2026-12-10): in standard
  mode `resolveConversationSpec` IGNORES a chat record's stored model pin —
  it is creation-time artifact data and never a runtime choice. A stale pin
  cannot override the policy-overlaid strong slot; dev builds keep the
  picker and the pin.
- `GET <base>/v1/models` supplies the provider catalog, cached in
  `data/ignoro-models.json`; the compiled `IGNORO_MODELS` seeds are only the
  offline fallback. A model the proxy adds therefore needs no app release. A
  discovered model with no published rate is displayed UNPRICED, never
  "$0.00".
- The wire shape is the proxy's, not OpenAI's: `toIgnoroModel` declares
  `compat: { supportsStore: false, maxTokensField: "max_tokens" }`. pi detects
  compatibility from the base URL, so without it our host looked like
  `api.openai.com` and gained `store: false` plus `max_completion_tokens` —
  which a strict upstream (the Mistral relay) rejects with 422
  `extra_forbidden`, and which DeepSeek silently dropped, losing the output cap.
  Add nothing OpenAI-specific to a request without checking the upstream first.
- SubQ (Savant 1.4) is served BY THE PROXY, never by this app: there is no
  `subq` provider here, users hold no SubQ key, and the proxy rates it at zero
  credits while its preview lasts. A model the proxy lists but cannot serve
  (missing upstream key) fails at the proxy, not in this client. It is
  **UNPRICED** in this app, never "0 credits" (owner ruling 2026-12-15):
  `GET /v1/models` carries limits, not prices, so a zero we were not told is a
  number we must not print — `ignoroPricedModelIds()` seeds no SubQ entry, and
  `tests/model-catalog.test.ts` pins that projection. Seeding zeros would be
  honest only until the preview ends, and nothing here would notice.
- **Costs are OURS to estimate, never pi's** (owner ruling 2026-12-22). We run
  different models on different keys, so the rates behind every usage figure are
  the ones we publish: `ignoroModelSeeds()` in `src/server/ignoro-provider.ts`
  mirrors ignoro-billing's per-model upstream rates, they are registered into
  pi's registry as each `ignoro:*` model's `cost`, and the proxy's `/v1/models`
  keeps a discovered model honest. pi supplies arithmetic (`calculateCost`),
  never a price. A pricing expectation in a test derives from
  `ignoroModelSeeds()` through `seedCost()` in `tests/fork-fixtures.ts`; an
  assertion quoting a pi catalogue rate is wrong twice — it is not our bill, and
  pi reprices between releases.
- Code: `src/core/model-policy.ts` (pure: parse, chain, overlay),
  `src/server/model-policy.ts` (fetch, cache, apply at the composition root),
  `src/server/ignoro-provider.ts` (live catalog). The gate is
  `STANDARD_USER_SETTINGS`; development builds keep the whole picker.

# Antigravity stays dormant (owner decision, 2026-12-22)

The 0.9.0–0.9.3 merge brought a Google Antigravity (ACP) integration. It does
**not** ship:

- `antigravityEnabled()` in `src/server/antigravity-config.ts` returns a pinned
  `false`, with the rationale in the comment.
- The `/api/antigravity` route is deleted, and Antigravity's own test files went
  with it.
- The `ANTIGRAVITY_PROVIDER` constant and the settings field survive, because
  `chats.ts`, `chat-handler.ts`, `turn-runs.ts` and `compaction.ts` thread the
  provider through shared branches. Removing the source wholesale was weighed
  and rejected as riskier than leaving it unreachable.

Dormant means unreachable, not merely off: do not add a default, a settings row,
a menu entry or a route that can turn it on. `docs/antigravity-acp.md` keeps the
integration described for the day the owner reconsiders.

## The original LearnHarness on this machine — not this project

A separate, genuine LearnHarness installation exists on the owner's machine. It
is the upstream app, not a build of this fork, and it is **irrelevant to any task
in this repo**:

- app: `~/Applications/LearnHarness-0.8.0-x86_64.AppImage` (its own embedded
  desktop entry says `Name=LearnHarness`, icon `learnharness`)
- menu entry: `~/.local/share/applications/learnharness.desktop`, which launches
  that AppImage
- its state: `~/.config/LearnHarness` (`auth.json`, `data/`, Chromium profile)

Never modify, migrate, repair, rename or delete anything it owns — not its data
directory, not its `.desktop` entry. Do not launch it to test Ignoro, do not
treat it as a source of Ignoro records, settings or behavior, and do not repoint
its menu entry at an Ignoro build unless the human explicitly asks for that.
Reading its data is out of scope for work here; if a diagnosis ever requires it,
ask first. The app's own agent file tools deny that tree as well (audit A1 fix,
2026-12-29 — `src/agent/tools/legacy-profile.ts`, on the debrand SKIP list so
the upstream spelling survives). Its existence tells you nothing about what
Ignoro does or where Ignoro stores data — that is documented under *Data
locations* below.

# Upstream merges (sync reopened, owner decision 2026-12-22)

The sync is **open again**. It had been closed on 2026-12-11 ("no upstream
merges"); the owner reopened it on 2026-12-22 to take the 0.9.0–0.9.3 line,
which is the largest wave upstream has shipped since this fork started. So
`upstream` (`amosblomqvist/learnharness`) and `~/Projects/learnharness` are
reference **and merge sources** again.

How a merge happens:

- On a `merge/upstream-<version>` branch, never straight onto `main`. It lands
  on `main` only when `npm run typecheck`, `npm run lint` and `npm test` are all
  green on the merged tree.
- **Every conflict is resolved against this file, not against upstream.** A file
  taken wholesale from upstream is re-read for the Ignoro naming, the
  server-steered model surface, the standard-mode gate, the UNPRICED-model rule,
  the no-upstream-pointers rule (*What this app is*) and the plugin-API
  generation rule below.
- `git checkout --theirs` plus replaying our diff is never a shortcut: it
  silently drops upstream logic. It cost md-blocks its fence-copy rewrite
  exactly that way, and the merge that "passed" shipped the regression.
- A red suite after a merge is a question, not a chore. Decide which side is
  right — our behaviour or upstream's test — and record the reason in the
  commit. 0.9.3 surfaced four of these: chat-record model pins (standard mode
  ignores them), the removed upstream credit/advisory links, and a genuine
  regression of ours (a disabled plugin had lost its host settings page).
- **History we already have stays.** The older merges — the last was `a37193d6`
  (23 commits, deliberately ahead of a tag) — remain as they are. Never rewrite,
  rebase or squash them.

Three things outlive any merge, because they are about naming and generation,
not about merging:

- **Release tags stay `<upstream version>-ignoro.<n>`** — e.g.
  `v0.9.3-ignoro.1`. The triple names the last upstream release this fork
  descends from and moves only when a merge moves it (`0.8.0` → `0.9.3` did);
  the counter is ours and resets under a new triple. Never reuse a number,
  never tag a bare upstream version.
- **`npm run debrand`** re-applies the Ignoro naming over the tracked tree and
  is idempotent — run it after touching names. Read
  `scripts/rebrand/README.md` for the three replacement rules, the identifiers
  it keeps and the identity values it cannot reach. Owner ruling 2026-12-10:
  only shipped, user-visible copy and product identity must read Ignoro;
  developer docs and the lowercase identifiers that keep upstream's name are
  deliberate, so do not re-report them. Because the pass rewrites prose, text
  naming the ORIGINAL LearnHarness installation belongs in this file and in
  `docs/` on its skip list — a guide naming the original app otherwise becomes a
  false sentence.
- **`docs/plugin-api/` is generated, never hand-edited**: run
  `scripts/build-plugin-types.mjs` into a temp dir, then
  `scripts/build-plugin-api-reference.mjs` into `docs/plugin-api`. After a
  plugin-API type change regenerate **all four** `.sdk` copies
  (`cd plugins/<name> && node ../../scripts/build-plugin-types.mjs .sdk` for
  `coding-questions`, `drawing-pad`, `rich-code-blocks`, `ui-showcase`): they all
  publish the same package id and version, so TypeScript resolves every
  `learnharness-plugin-api` import to whichever copy it loads first, and three
  stale copies once produced 60 phantom "no exported member" errors.

# No guessing

All design authority belongs to the human. **Never guess a design or implementation decision.** If anything is ambiguous — naming, behavior, data shapes, UX, defaults, scope boundaries, prompt wording — STOP and ask with the ask-user-question tool before proceeding. If you are "a little unsure," you are unsure: ask. A wrong guess is far more expensive than a question. Ask early, ask specific, one question per call.

Concretely: first investigate and plan rigorously (asking the user design questions along the way), get the plan approved by the user, and only then implement. Implementation should be mechanical execution of an approved plan — not interpretation.

# Running this repo

The app ("Ignoro") is a Next.js web app packaged as an Electron desktop app (electron-builder), with a standalone server bundle shipped as extraResources.

What is left to do lives in `docs/todo.md` — read it first, and keep it current
when work lands or a new blocker appears.

## Requirements

- Node 26 and npm (CI uses `node-version: "26"`)
- `npm install` (or `npm ci`), then `npm run plugins:setup` before the first build

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Web dev server at `http://localhost:3000`; data lives in the repo-root `data/` dir |
| `npm run desktop:dev` | Electron dev shell around the dev URL (`LH_DEV_URL`); its Chromium profile is isolated in `~/.config/Ignoro-dev` |
| `npm test` | Full test suite (tsx --test over `tests/`) |
| `npm run typecheck` / `npm run lint` | tsc --noEmit / eslint |
| `npm run build` | Next.js production build |
| `npm run desktop:dist` | **macOS-only** packaged build (`--mac --arm64`, Apple keychain signing); Linux/Windows packages come from CI |
| `npm run desktop:dist:dev` | Packaged **dev** app (`--linux --x64`) beside the official one: `Ignoro Dev`, own desktop entry, `dist-dev/` output, `~/.config/Ignoro Dev`; never checks for updates |

Packaging on Linux by hand — the same three steps CI runs, and the only way to
exercise a real installer while the macOS runner is unavailable:

```bash
npm run build                  # plugins + next build; check $? — never pipe it
node scripts/build-server.mjs  # standalone server into .next/standalone
npx electron-builder --linux --x64 --publish never   # dist/Ignoro-<version>-*
```

Run it as a packaged app with
`dist/Ignoro-<version>-x86_64.AppImage --appimage-extract-and-run --no-sandbox`
when FUSE is unavailable; it uses `~/.config/Ignoro/data`, and `logs/main.log`
records the loopback port, the window and the updater's result.

Testing like a user without risking the real install: `npm run desktop:dist:dev`
builds `dist-dev/IgnoroDev-<version>-x86_64.AppImage`, a second app beside the
official one — different product name, appId (`com.ignoro.IgnoroDev`), desktop
entry (`ignoro-dev.desktop`), executable and WM class, so both can run at once,
and its own config folder `~/.config/Ignoro Dev` that may be corrupted or deleted
at will. `electron-builder.dev.yml` extends the release config for exactly those
values. `electron/main.cjs` reads `productName` from the packed `package.json`
(it drives the window title, the userData folder and the updater gate) and
disables the updater for any name other than `Ignoro`, so a dev build never
replaces itself with a published release.

## Data locations (Linux)

- Packaged app: `~/.config/Ignoro/data` (+ `auth.json`, `logs/`), from
  `PRODUCT_NAME` in `electron/main.cjs` — the packed `package.json`'s
  `productName`, defaulting to `Ignoro` — via `app.setName` and the
  `LH_DATA_DIR` seam in `config.ts`
- Packaged dev app (`npm run desktop:dist:dev`): `~/.config/Ignoro Dev/data` —
  disposable by design; corrupting or deleting it must never touch the official
  profile
- Dev shell: Chromium profile in `~/.config/Ignoro-dev`; **app data still lands
  in the repo-root `data/`**, because `npm run dev` starts the server without
  `LH_DATA_DIR`
- Web dev mode: repo-root `data/`
- `npm test` never writes there: the test script points `LH_DATA_DIR` at a fresh
  temporary directory, so a suite that forgets the per-file seam (set the
  variable before the first import that loads `config.ts`, then `await import()`
  the app modules) cannot pollute the dev tree
- `~/.config/LearnHarness` belongs to the original LearnHarness installation —
  **never touch it**, see *The original LearnHarness on this machine* above

## Optional env (`.env.local`, never committed)

- `IGNORO_API_KEY` — personal token for the Ignoro token proxy
- `IGNORO_API_BASE_URL` — proxy base URL (defaults to the hosted service
  `https://api.magistro.education/v1`; set `http://localhost:8000/v1` here to
  point a dev build at a local proxy)

# Localization (English/Italian)

- Source of truth: `src/core/i18n/en.ts` (`as const`); `it.ts` is typed
  `Record<MessageKey, string>`, so a missing or extra key is a typecheck
  failure. Add keys to BOTH files, same order, appended at the end.
- Components: `const t = useT()` (`@/components/i18n`), or
  `const { locale, t } = useLocale()` when the locale is also needed. In JSX,
  interpolate — `label={t("key")}`; a bare `label="t(…)"` breaks the build.
- Never key behavior off English copy: select elements by `data-*` or
  `data-testid`, never by `aria-label`.
- Scope is app UI text only. Not localized (owner decision): plugin content
  and menus, Electron menus, server error text, agent prompts, model/provider/
  theme names, and number/unit formatters (`k`/`M`, `off`, `in`/`out`).
- Placeholders (`{n}`, `{provider}`, `{message}`) are part of the value. A
  locale may drop one but must never name a slot English never fills, or the
  raw braces render; `tests/i18n.test.ts` enforces that direction.
- The community-plugin surface is English on purpose: standard mode
  (`STANDARD_USER_SETTINGS = true`) drops its Settings nav entry, so the
  catalog browser and the community half of `plugins-section.tsx` are
  unreachable. Translate them before unhiding them, never after. The dictation
  block sits behind the hidden Providers section for the same reason — it IS
  translated, but expect it to be invisible until that section returns.
- `docs/i18n-todo.md` carries the conventions, the owner rulings and the one
  remaining task (the owner's own Italian click-through).

# Tool toggles

`research`, `demo`, `visual`, `pdf` are the toggleable tools (`TOGGLEABLE_TOOLS`
in `src/core/pending.ts`). An absent key means enabled — EXCEPT `demo`, which
is opt-in: `TOOL_DEFAULT_ENABLED` pins it off and `applyToolDefaults` bakes
that in during settings resolution, because it is the tool that burns credits
per run. The settings row reads the RAW record, so it must ask
`toolEnabledByDefault(id)` as well, or it will render on while the agent runs
without it.

# Release versions and builds

Our version is `<upstream version>-ignoro.<n>` (`0.9.3-ignoro.1`), a semver
prerelease on purpose: the suffix says which upstream release the build carries.
That has one consequence that must be preserved everywhere — **compatibility
reads the numeric triple, plugin manifests do not get the suffix**:

- `src/core/plugins.ts` validates the APP version through `appVersionTriple`
  (accepts `x.y.z` plus an optional `-suffix`), while manifest `version` and
  `minAppVersion` stay strictly `x.y.z`. Loosening the manifest rule breaks
  authors; tightening the app rule rejects every plugin with "Plugin is
  disabled or unavailable", core plugins included. Both halves are pinned in
  `tests/version-compatibility.test.ts`.
- `compareCommunityVersions` compares triples for the same reason: a suffixed
  version split on `.` yields `NaN` and silently matches no catalogue release.
- `scripts/build-plugin-authoring.mjs` stamps the TRIPLE into example
  manifests' `minAppVersion` and keeps the full version only in `bundle.json`.
- Semver would rank a prerelease below its release, so do not "fix" any of this
  by making `0.9.3-ignoro.1` mean less than `0.9.3`.

Build steps report failure only if you let them: `npm run build | tail -3` exits
with `tail`'s status, so a failed build looks successful and the previous
`.next` gets packaged — that is how one broken server bundle shipped into an
AppImage. Run each step on its own, check `$?`, and verify the fix is present in
the artifact (`grep` the packaged `src/` or the compiled chunks) before calling
a build good.

# Release checklist — remind the human

The full operational procedure — numbering, the checks, the CI run, the site
update in `ignoro-billing`, the collected traps — is
[`docs/release-runbook.md`](docs/release-runbook.md). Read it before the first
command of a release.

When making a desktop release, the human must personally do these steps; the agent should remind them:

1. Set `version` in `package.json` to the release name itself —
   `<upstream version>-ignoro.<n>`, e.g. `0.9.3-ignoro.1` — commit as
   `release: prepare <version>`, push `main`.
2. Push an annotated tag `v<version>` (so `v0.9.3-ignoro.1`) — CI hard-fails if
   the tag ≠ `v` + package.json version. The tag triggers the "Desktop release"
   workflow. An `-ignoro.n` version is a semver prerelease, which is why
   `electron/main.cjs` sets `allowPrerelease = true` (electron-updater would
   otherwise only enable it for clients already on a prerelease). Keep that
   line; the updater test pins it.
3. CI runs quality gates, builds mac/win/linux, uploads into **one draft release** (verify job checks the 11 assets). The macOS notarization queue can take ~2 hours — a long-running mac job is normal.
4. **Human-only, after the run is green:** review the draft, write release notes, and click **Publish** (drafts are invisible to users and to the auto-updater).
5. **Human-only:** test-install the artifacts (e.g. the Linux AppImage) before calling it done.
6. The repo must stay **public** — the auto-update feed is downloaded anonymously from GitHub Releases.
7. Auto-update support: macOS and Windows auto-update; on Linux only the **AppImage** auto-updates (`.deb` installs must reinstall manually).
8. Changing `appId`/product name breaks in-place auto-updates — users then need a fresh install.
9. The only update notification is the app's own startup check (`checkForUpdates`
   in `electron/main.cjs`, packaged builds only). Never add a bot, webhook or
   workflow that announces releases elsewhere, and never point one upstream.
