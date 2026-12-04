<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# No guessing

All design authority belongs to the human. **Never guess a design or implementation decision.** If anything is ambiguous — naming, behavior, data shapes, UX, defaults, scope boundaries, prompt wording — STOP and ask with the ask-user-question tool before proceeding. If you are "a little unsure," you are unsure: ask. A wrong guess is far more expensive than a question. Ask early, ask specific, one question per call.

Concretely: first investigate and plan rigorously (asking the user design questions along the way), get the plan approved by the user, and only then implement. Implementation should be mechanical execution of an approved plan — not interpretation.

# Running this repo

The app ("Ignoro") is a Next.js web app packaged as an Electron desktop app (electron-builder), with a standalone server bundle shipped as extraResources.

## Requirements

- Node 26 and npm (CI uses `node-version: "26"`)
- `npm install` (or `npm ci`), then `npm run plugins:setup` before the first build

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Web dev server at `http://localhost:3000`; data lives in the repo-root `data/` dir |
| `npm run desktop:dev` | Electron dev shell around the dev URL (`LH_DEV_URL`); data is isolated in `~/.config/Ignoro-dev` |
| `npm test` | Full test suite (tsx --test over `tests/`) |
| `npm run typecheck` / `npm run lint` | tsc --noEmit / eslint |
| `npm run build` | Next.js production build |
| `npm run desktop:dist` | **macOS-only** packaged build (`--mac --arm64`, Apple keychain signing); Linux/Windows packages come from CI |

## Data locations (Linux)

- Packaged app: `~/.config/Ignoro` (from `PRODUCT_NAME` in `electron/main.cjs` via `app.setName`)
- Dev shell: `~/.config/Ignoro-dev`
- Web dev mode: repo-root `data/`
- `~/.config/LearnHarness` is a separate legacy app — **never touch it**

## Optional env (`.env.local`, never committed)

- `IGNORO_API_KEY` — personal token for the Ignoro token proxy
- `IGNORO_API_BASE_URL` — proxy base URL (defaults to `http://localhost:8000/v1`)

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

# Release checklist — remind the human

When making a desktop release, the human must personally do these steps; the agent should remind them:

1. Bump `version` in `package.json`, commit as `release: prepare <version>`, push `main`.
2. Push an annotated tag `v<version>` — CI hard-fails if the tag ≠ `v` + package.json version. The tag triggers the "Desktop release" workflow.
3. CI runs quality gates, builds mac/win/linux, uploads into **one draft release** (verify job checks the 11 assets). The macOS notarization queue can take ~2 hours — a long-running mac job is normal.
4. **Human-only, after the run is green:** review the draft, write release notes, and click **Publish** (drafts are invisible to users and to the auto-updater).
5. **Human-only:** test-install the artifacts (e.g. the Linux AppImage) before calling it done.
6. The repo must stay **public** — the auto-update feed is downloaded anonymously from GitHub Releases.
7. Auto-update support: macOS and Windows auto-update; on Linux only the **AppImage** auto-updates (`.deb` installs must reinstall manually).
8. Changing `appId`/product name breaks in-place auto-updates — users then need a fresh install.
