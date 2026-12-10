# Rebranding this fork

Ignoro is an independent, renamed clone of LearnHarness. Upstream's text keeps
arriving through merges, so the naming has to be re-applied by machine. This
folder holds the one program that does it and the reasoning behind it.

- `debrand.mjs` — the pass itself, run as `npm run debrand`.
- `README.md` — this page: why we rename, what the pass changes, and what it must
  never touch.

Nothing else in the repository renames anything. The bulk rename happened once,
by hand, in three commits (see *History* below); those are not re-runnable.

## Why we rename

The licence (AGPL-3.0) requires the original notices and attribution to stay,
but the product must not send anything back to LearnHarness — no telemetry, no
reporting, no requests to upstream services, repositories or docs. Ignoro is the
name everywhere a user can meet it: product name, `appId`, window title, data
directories, shipped docs and UI. "LearnHarness" survives only in licence
attribution, in this fork's history, and in the description of the original
LearnHarness installation that also lives on the owner's machine.

The other half of the rule: no link, endpoint or default may point a user at
LearnHarness. When a shipped surface needs one, we remove the feature or refuse
it explicitly — never quietly keep an upstream address.

**Owner ruling, 2026-12-10 — scope.** Only shipped, user-visible copy and product
identity must read Ignoro. Maintainer and developer docs may name upstream,
because an agent learns which project that is from `AGENTS.md`, and so may the
lowercase identifiers a learner never sees. Those are listed under *Identifiers
we keep* below and must not be re-reported as leaks.

## What `npm run debrand` does

It walks `git ls-files`, so only tracked files are considered, and only text
extensions (`.md`, `.ts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.json`, `.yml`, `.css`,
`.html`, `.py`, `.sh`, `.svg` and a few more). Every file is read, the rules below
are applied, and a file is written back only if it actually changed. It is
idempotent: a second run reports `nothing to rewrite — already de-branded`.

### The three replacement rules

| Rule | Why |
| --- | --- |
| `skills/learnharness/` → `skills/ignoro/` | upstream's learning-data skill folder is renamed in the fork |
| frontmatter `name: learnharness` → `name: ignoro` | the skill's own frontmatter name follows the folder |
| `LearnHarness` → `Ignoro` | the product name in prose, copy, paths and URLs |

The last rule uses a negative lookbehind, `(?<!X-)LearnHarness`, so the
title-cased spelling `X-LearnHarness-Desktop` survives: it is the test form of
the internal `x-learnharness-*` header family, which is an identifier, not copy.
Order matters — the path rule runs first so the capital rule cannot eat the
folder name.

One operation is not a text replacement: `renameSkillDirectory()` moves
`skills/learnharness/` back to `skills/ignoro/` if a merge reintroduced upstream's
folder.

### What it never rewrites

`SKIP` in `debrand.mjs` is the whole list. Its reasons:

- **Attribution and history:** `LICENSE`, `THIRD-PARTY.md`, `docs/archive/`.
- **The rule-holders:** `AGENTS.md`, `docs/todo.md`, and this folder. They have to
  name upstream and spell out the identifier map, and a renamed
  `docs/todo.md` produced false statements ("the original Ignoro app and its
  `~/.config/Ignoro`", "Ignoro endpoints are gone from shipped code").
- **Generated trees:** `node_modules/`, `.next/`, `dist/`, `core-plugins/`,
  `public/plugin-authoring/`, each plugin's `dist/` and `.sdk/`, and every
  `package-lock.json`.

Anything that must name upstream belongs on that list, with its reason. Silently
letting the pass rewrite a sentence is how the two false statements above were
created.

### Identifiers we keep

These are identifiers, not copy, and the fork keeps them deliberately:
`skills/learnharness-plugins/` and its shipped zip, the `learnharness-plugin-api`
package name, the `x-learnharness-*` headers (and `X-LearnHarness-*`), the ChatGPT
tool namespace and the Claude Code bridge name (`learnharness`, `mcp__learnharness__*`).

The following are kept by the 2026-12-10 ruling because no learner sees them:
`docs/plugin-architecture.md`'s `learnharness.ai` feed address, the
`Symbol.for("learnharness.*")` brands (plugin-host error, custom-provider
revision, local STT), `application/x-learnharness-source`, the
`.learnharness-<id>.tmp` update temp name, the plugin package names
(`@learnharness/flashcards`, `learnharness-{coding-questions,drawing-pad,
rich-code-blocks,ui-showcase}`) and `learnharness-web` in
`scripts/sync-community-catalog.ts`. They are all lowercase, so the CamelCase
rule never matched them in the first place — the ruling only settles the
question of whether they should.

## What the pass cannot change

Product identity lives in configuration, not in strings a rename can reach. When
it changes, it changes by hand, in one commit, because it breaks in-place
auto-updates and existing data directories:

- `electron-builder.yml` — `appId: com.ignoro.Ignoro`, `productName: Ignoro`.
- `electron/main.cjs` — `PRODUCT_NAME = "Ignoro"`, which through `app.setName`
  decides the profile directory (`~/.config/Ignoro`) and the dev variant
  (`~/.config/Ignoro-dev`).
- `app/layout.tsx` — window title and page description.
- `package.json` — `name`, `description`, `homepage`.
- `build/icon.icon`, `build/icon.png` and `scripts/make-icons.mjs` — the icons
  and the flat-design generator.
- The release version suffix `-ignoro.<n>`, which names the upstream release the
  build carries.

Two prefixes are kept on purpose and are not part of the rename: the `LH_*`
environment variables (`LH_DATA_DIR`, `LH_AUTH_FILE`, `LH_DEV_URL`, …) and the
`lh-` CSS classes.

## History

| Commit | What it did |
| --- | --- |
| `37c24560` | rebranded LearnHarness to Magistro (an earlier name of this fork) |
| `88b9c3d2` | renamed Magistro to Ignoro |
| `90aa173c` | finished the Ignoro rename and dropped the upstream pointers |
| `28e983f6` | added the de-brand pass as a re-runnable script — this folder's origin |

## Running and verifying it

Run it after every upstream merge, before the checks:

```sh
npm run debrand
```

On an already de-branded tree it prints `nothing to rewrite — already de-branded`
and changes nothing. To prove the pass still works after touching it — for
example after moving this folder — plant a probe and revert it:

```sh
printf '\nProbe: a LearnHarness sentence.\n' >> docs/development.md
npm run debrand          # must report docs/development.md
git checkout -- docs/development.md
```

Then run the merge checks: `npm run typecheck`, `npm test`, and the Python skill
tests in `tests/skills/`. The procedure itself, with the regeneration steps that
merges cannot do, is in `AGENTS.md` under *Upstream merges and the de-brand pass*.
