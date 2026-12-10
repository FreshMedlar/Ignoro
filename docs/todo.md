# Open work — Ignoro

The single list of what is left. Two documents hold the detail: the release
backlog in [release-todo.md](release-todo.md) and the localization handoff in
[i18n-todo.md](i18n-todo.md). Process rules live in `AGENTS.md`.

State: `main` carries the merged upstream v0.8.0 tree, the fork is renamed
throughout, versions are `0.8.0-ignoro.1`. The first release is launched: the
tag `v0.8.0-ignoro.1` is pushed and its draft holds the 6 windows/linux
assets; only the mac job is pending GitHub's arm64 queue. Nothing is
published. `main` also carries two shipped-in-spirit fixes the draft
predates: the packaged connect callback (`9f9426e2`) and the standard-mode
conversation-pin ruling (`136dc0c4`) — see §3.5. The proxy is deployed
(2026-12-10) with SubQ leading and DeepSeek behind it, both live-verified.

## 1. Ship the first fork release — blocked on the macOS arm64 queue

- **Blocker.** `Package (mac-arm64)` on `macos-26` loses GitHub's arm64 queue
  lottery: the job queues ~15 minutes, then GitHub auto-cancels it with "The
  job was not acquired by Runner of type hosted even after multiple attempts".
  Upstream's identical job succeeds — the pool is intermittently healthy — and
  `Standalone (mac-arm64)` in CI reddens the badge for the same reason.
- **2026-12-08:** the release was launched (tag `v0.8.0-ignoro.1`, run
  48180983005): gates green, draft created, windows and linux packaged and
  uploaded (6 of 11 assets). Mac lost the queue twice — the first attempt plus
  one `rerun --failed` — so the owner stopped the retry loop for the night.
- **2026-12-09/10:** the pushes to `main` since the launch (connect flow,
  credits display, model-surface retirement) each reddened the CI badge the
  same way — `Standalone (mac-arm64)` lost the same lottery with the same
  annotation; every real gate stayed green.
- **2026-12-10: the retry loop is running again.** Attempts 2 and 3 lost
  the lottery; attempt 4 is queued and the 20-minute cron loop keeps
  re-running only the failed mac job each time it loses — the tag and draft
  already exist and nothing is re-pushed. The exact commands are §2 of
  [release-todo.md](release-todo.md).
- Once mac lands its 5 assets the draft holds 11, `Verify draft release` gates
  it automatically, and the human steps follow: review, write notes,
  **Publish**, then test-install an artifact.
- The auto-updater cannot be proven until something is published: it currently
  reports `No published versions on GitHub`, which is correct while only a
  draft exists. `allowPrerelease` is already set, so `-ignoro.N` builds will be
  offered once a release exists.

## 2. Release housekeeping — done

The stale `v0.7.1` draft (6 pre-merge assets) and its tag were removed on
2026-12-07, locally and on the remote, so the fork carries no releases and no
tags. `v0.8.0-ignoro.1` will be the first.

## 3. Server-steered models — built and deployed

**Owner decision, 2026-12-09.** End users see no model surface at all: no model
pill, no thinking control, no Strong/Cheap/Vision slots, no provider list, no
key editor. They sign in, open the app and type. The proxy decides which model
runs and says so at startup; changing routing is a server edit, never an app
release. See AGENTS.md → *Server-steered models* for the contract.

**Built in this repo** (`npm run typecheck` clean, `npm test` green, including
`tests/model-policy.test.ts`):
`src/core/model-policy.ts` (parse / chain / one-model overlay),
`src/server/model-policy.ts` (fetch `GET /v1/model-policy`, atomic cache in
`data/model-policy.json`, overlay at `effectiveSettings`), the live catalog in
`src/server/ignoro-provider.ts` (`GET /v1/models` → `data/ignoro-models.json`,
seeds as offline fallback, unpriced for models without a published rate), the
thinking control hidden in standard mode, and docs
(`AGENTS.md`, `getting-started.md`, this file).

**Built in `~/Projects/ignoro-billing`, committed and pushed, deployed
2026-12-10** (commits `0beef93` + `e1fcb64`; 116 pytest
green): `app/providers/subq.py` (SubQ Savant 1.4, `temperature` forced to 1,
`reasoning_effort` mapped to low/high/max and omitted for off),
`subq-savant-1.4` in `app/pricing.py` at ZERO credit rates (free preview, no
peak multiplier, provisional 32 768 output cap), SubQ prepended to the routing
pool when `SUBQ_API_KEY` is set, `GET /v1/model-policy` +
`app/model_policy.py` (env `MODEL_POLICY_JSON` → `app_settings` row → built-in
default that leads with SubQ), `scripts/model_policy.py` to change the order
without a redeploy, and tests.

**Left to do, in order:**

1. **Done 2026-12-09/10 — both trees committed and pushed.** Here `6494379c`
   carries the model-policy code plus the owner's model-pill retirement wave
   (`components/stats-bar.tsx`, `home.tsx`, `new-session.tsx`, `setup-cta.tsx`,
   `usage-format.ts`, the `picker.sessionModel` / `picker.strongTierFooter`
   keys, and their tests); billing `0beef93` + `e1fcb64` carry the SubQ work
   plus the owner's referral/pack edits (`app/routers/billing.py`,
   `app/routers/referrals.py`, `static/index.html`, `tests/test_referrals.py`,
   the pack-description strings in `app/config.py`). The owner's read-through
   of those commits is still open.
2. **Done 2026-12-10 — `SUBQ_API_KEY` set on the VPS and the proxy deployed.**
   116 pytest green locally, rsync, `.env` updated on the server, image rebuilt,
   containers recreated healthy. Verified live: `/health` 200, `GET
   /v1/model-policy` with a real token returns `subq-savant-1.4` first (no
   longer 404). The packaged app's connect flow is also verified end-to-end:
   the loopback callback 403'd in packaged builds until `9f9426e2` exempted
   exactly that route from the desktop gate. **Later the same day:**
   `DEEPSEEK_API_KEY` (empty since the first deploy — DeepSeek was never
   actually configured, masked until now by the wallet 402) was set on the VPS
   and verified live; the pool is SubQ-first with real DeepSeek failover.
   Note: upstream answers `deepseek-chat` with model `deepseek-flash` —
   DeepSeek's own aliasing; we bill per our catalog either way.
3. **Done 2026-12-10 — SubQ live-verified through the deployed proxy** with
   the owner's key: a non-streaming chat turn, a streaming turn (SSE with
   `[DONE]`, reasoning deltas arriving before content), a function-calling
   turn (`finish_reason: tool_calls`), and the `reasoning_effort` sweep (low
   mapped, default high, max) — all at zero credits. `GET /v1/models`
   publishes no per-model limits, so the provisional 32 768 output cap in
   `app/pricing.py` stays (the API docs recommend `max_tokens` above 16 000 or
   omitting it). One provider docstring correction landed in billing
   (`94d50b5`): minimal/medium/xhigh are accepted compat aliases, not errors.
4. **Decide the empty-wallet rule for the free model.** `proxy.py` refuses any
   request at `balance <= 0` (an explicit do-not-regress rule in the billing
   repo's AGENTS.md), so `subq-savant-1.4` costs 0 credits but is unreachable
   for a profile with no credit. Free-preview access for zero-balance profiles
   would change the hard spend limit — owner call, not made. **2026-12-10:**
   the owner's own profile was funded (top-up), unblocking personal testing;
   the end-user question — can a brand-new zero-balance profile reach the free
   model — is still open.
5. **Ship the harness.** Version bump, tag, publish and test-install per
   AGENTS.md → *Release checklist*. Builds without the model-policy fetch fail
   closed to the seeds (`deepseek-flash`, `deepseek-v4-1-flash-1017`); the proxy has served the real policy
   since the 2026-12-10 deploy. The `v0.8.0-ignoro.1` draft predates the
   model-surface work, the connect-callback fix (`9f9426e2`) AND the
   conversation-pin ruling (`136dc0c4`), so the first published release
   should be re-versioned (`0.8.0-ignoro.2`) — owner call.
6. **Done 2026-12-10 — plugin surfaces carry no model.** The owner's ruling:
   a plugin may not show or pick a model, and flashcards runs the server's
   cheap slot. `PluginModelPicker`/`PluginThinkingPicker`
   (`components/plugin-model-picker.tsx`) now return nothing under
   `STANDARD_USER_SETTINGS`, exactly like `components/model-picker.tsx:274`, so
   no plugin can reintroduce the surface (dev builds keep the pickers). The
   flashcards per-plugin pin is deleted outright — `modelOverride`/
   `thinkingOverride` left the settings vocabulary and the schema, a stored pin
   from an older build is stripped when the store opens (`store.cjs` migrate),
   and `resolveModel` reads only `catalog.slots.cheap`. Its settings page keeps
   the five study rows and nothing else: no slot toggle, no pickers, no catalog
   fetch.

## 4. Italian for the surfaces the upstream merge brought

**Done.** The dictation block (`settings.dictation.*`, `dictLang.label` /
`hintLabel` / `hintBatch` / `hintCustom`) and the chat lines the merge added
(`chat.plan`, `chat.closePlan`, `chat.evaluating`, `chat.evaluatingBadge`,
`chat.thinking`, `chat.thinkingBadge`, `chat.retrying`, `chat.wentWrong`) are
keyed in English and Italian; the Core-plugins empty state reuses
`settings.plugins.emptyCore`.

**Won't translate.** The community-plugin surface (catalog browser, restricted
mode, trust warning, install help) stays English because standard mode hides it
— `STANDARD_USER_SETTINGS = true` drops that nav entry. Translating it is
prerequisite work the day it is unhidden; the strings are still literals in
`components/settings/plugins-section.tsx` and
`components/settings/community-plugin-browser.tsx`.

**Residual.** A few dictation strings (engine-menu placeholders, Parakeet
status hints, "Cancel"/"Remove"/"Save", client-authored error lines) remain
English; [i18n-todo.md](i18n-todo.md) lists them. The owner's end-to-end
Italian click-through is still the last task there.

## 5. Local install on this machine

`~/.local/share/applications/ignoro.desktop` points at the locally built
`dist/Ignoro-0.8.0-ignoro.1-x86_64.AppImage`, with the icon from
`build/icon.png`. Repoint it (or reinstall) once a real release exists. The
original LearnHarness app and its `~/.config/LearnHarness` stay untouched — see
AGENTS.md.

## 6. Next upstream sync

Per upstream release tag, one week after upstream tags it. The procedure,
including `npm run debrand`, the regeneration steps and the verification
commands, is in AGENTS.md under *Upstream merges and the de-brand pass*.

**State 2026-12-10:** `upstream/main` at `a37193d6` (23 commits) is merged
ahead of a tag — upstream has tagged nothing since `v0.8.0`, which
`v0.8.0-ignoro.1` already carried. Nothing is pending until upstream tags
`v0.8.1`/`v0.9.0`; then the merge is that tag, and our release number needs an
upstream version to borrow again (`0.8.0-ignoro.2` would name a release the
tree no longer matches).

Three traps met during that merge, worth knowing before the next one:

- **`npm run debrand` rewrites prose that names the OTHER app.** It changed
  three sentences in this very file — "the original LearnHarness app and its
  `~/.config/LearnHarness`" became "the original Ignoro app and its
  `~/.config/Ignoro`", which is false — plus "LearnHarness endpoints are gone
  from shipped code" became "Ignoro endpoints", which inverts the meaning.
  They were restored by hand. **Owner ruling 2026-12-10:** the script skips
  `docs/todo.md` from now on (it is hand-written for exactly these sentences);
  the other docs are still rewritten, so prose naming the original installation
  belongs in this file, not in a guide.
- **After an upstream plugin-API change, regenerate all four `.sdk` copies**,
  not just the plugin whose sources use the new members:
  `cd plugins/<name> && node ../../scripts/build-plugin-types.mjs .sdk` for
  `coding-questions`, `drawing-pad`, `rich-code-blocks` and `ui-showcase`.
  All four publish the same package id and version, so TypeScript resolves
  every `learnharness-plugin-api` import to whichever copy it loads first —
  leaving three stale reported 60 phantom "no exported member" errors in
  `ui-showcase` that no amount of regenerating its own copy fixed.
- **Standard mode has no model pill.** Upstream tests that click
  `[data-testid="stats-model"]` need a fallback; that assertion in
  `tests/stats-cache-interaction.test.tsx` now falls back to the bar row.

## 7. Test-isolation leakage into the dev data dir

Discovered 2026-12-10 during the pin-fixture migration: some test files
statically imported store/config modules, hoisting them above their
`LH_DATA_DIR` env seam, so their fixtures wrote into the repo-root `data/`
(the dev data dir) instead of their scratch dirs. Over time that leaked ~850
fixture chat files, job records, and a test-written `settings.json` (last
hold: `github-copilot-subscription/claude-fable-5`). The holes are fixed in
every file the migration touched (all runtime imports now follow the seam,
`cache-retention` discipline), but:

- the leaked artifacts are still in `data/` — a cleanup pass must be
  careful: the dev's real chats live in the same tree, so match fixture
  names/patterns, never bulk-delete;
- other test files outside the migration may still leak — sweep the suite
  for static imports that resolve `config.ts` before the env seam.

## 8. Fork audit — where the retirement wave left seams (2026-12-10)

An audit scoped to what THIS fork added or changed (diffed against upstream
`e672f28e`, the commit `59a0deb1` merged): 227 modified files, 30 new, 31
Markdown files. Everything below is the fork's own, not upstream's.

**A. The policy overlay drops the thinking level, so standard mode runs
`medium`.** `src/server/ignoro-auth.ts:58` writes
`STANDARD_IGNORO_SLOT_DEFAULTS` with `thinkingLevel: "low"`
(`src/core/settings.ts:55`), but `withPolicyModel`
(`src/core/model-policy.ts:96-104`) rebuilds every slot as bare
`{provider, id}` — no `thinkingLevel`, no `cacheRetention`. Resolution finds no
level and `src/agent/models.ts:148` takes the first `DEFAULT_THINKING_ORDER`
entry the model supports: medium. So every standard-mode turn spends more
reasoning tokens than the connect default intends, and the level half of
`STANDARD_IGNORO_SLOT_DEFAULTS` never reaches the engine.
**Owner ruling 2026-12-10:** the level is the SITE's decision. The proxy will
serve per-role model + reasoning, and its dashboard gains an admin section to
set both per role; the harness applies what it is told and never invents a
level. **Fixed in this repo:** the policy parses optional `slots`/`roles`
targets (`{model, reasoning}` each, additive under version 1), and `withPolicy`
applies the site's model per tier/role while keeping the record's level when the
site names none — so the connect default's `low` now reaches the engine.
`cacheRetention` is preserved too. Tests in `tests/model-policy.test.ts` pin
each case.

**Done in `ignoro-billing` (2026-12-10, commit `2a264c8`, deployed):** the
payload serves optional `slots`/`roles` targets under the same version 1, and
the dashboard gained a **Models** admin tab (`ADMIN_EMAILS`-gated, session
only) that sets the model and reasoning of each tier and each background role,
with `GET/PUT/DELETE /model-policy` behind it. `scripts/model_policy.py` still
reorders and now keeps the targets instead of wiping them. Verified live:
`/health` 200, the tab ships in `/app`, and the deployed `/v1/model-policy`
parses in the harness and resolves `strong→subq/high`,
`cheap→subq/low` (the site's level, not `medium`), `vision→off`,
`auditor→deepseek-v4-pro/xhigh`. 128 billing tests green.

**Second ruling the same day (`e7ec3be`):** the levels are the MODEL's, and
were checked per model. Both served models always reason and accept
`low`/`high`/`max` only, so the dashboard no longer offers `off` (or
`minimal`/`medium`/`xhigh`) — a level the provider would swallow is a setting
that does nothing. `ModelSpec.reasoning_levels` carries the list (overridable
via `MODEL_PRICING_JSON`), saving drops a level the chosen model refuses while
keeping its model, and a guard test fails if a reasoning model declares none.
Also: only `deepseek-flash` is served — `deepseek-v4-pro`, `deepseek-chat` and
`deepseek-reasoner` left the catalog, so this repo's `IGNORO_MODELS` seeds are
now SubQ-less and flash-only, and the proxy's order is subq → flash.

**Mistral relay, added the same day.** The same model is also served through
Mistral as `deepseek-v4-1-flash-1017` (0.30 in / 1.20 out / 0.007 cache-hit per
1M, `peak_multiplier` 1.0 because Mistral has no peak windows). Reaching it took
two fixes, both in `ignoro-billing`: every pool entry now carries a
`PROVIDER_<NAME>_MODELS` allowlist — unset means "serves any catalog model", so
`deepseek` was offered the relay's id first, answered 400, and 4xx is
deliberately never failed over — and the relay's replies are content BLOCKS
(`thinking`/`text`) rather than OpenAI strings, so `app/providers/mistral.py`
flattens them into `content` + `reasoning_content` per delta. Verified live at
`low`/`high`/`max`, streaming and non-streaming: the answer arrives as `391`
with the reasoning on its own field. This repo's `IGNORO_MODELS` seeds carry the
relay id and its rates — rates live only in the seeds, so a discovered model
without one renders UNPRICED.

**And the wire shape was wrong for a strict upstream (fixed the same day).**
pi-ai detects OpenAI compatibility from the base URL, so `api.magistro.education`
— an unrecognised host — was treated as `api.openai.com`: the app sent
`store: false` and renamed its output cap to `max_completion_tokens`. DeepSeek
ignores unknown fields, but Mistral answers 422 `extra_forbidden` to either, so
the first packaged turn through the relay failed with "Upstream returned HTTP
422". `toIgnoroModel` now declares `compat: { supportsStore: false,
maxTokensField: "max_tokens" }`, and the captured wire payload is exactly
`model, messages, max_tokens, stream, stream_options, reasoning_effort`. The
pair is pinned in `tests/ignoro-provider.test.ts`. Side effect worth knowing:
`max_tokens` is now actually APPLIED on DeepSeek direct, where the renamed field
had been silently dropped.

**B. The shipped flashcards core plugin no longer shows a model surface.**
Resolved 2026-12-10 (§3 item 6 has the detail): the host pickers are gated on
`STANDARD_USER_SETTINGS`, and the plugin's own pin — which used to OUTRANK the
policy at `backend.cjs:229` — is deleted, with stored pins stripped on open.
Generation reads `catalog.slots.cheap` only, so the cheap slot in the site's
Models tab is the one and only choice.

**C. LearnHarness endpoints are gone from shipped code.** Fixed 2026-12-10 by
owner ruling (neutralise, don't delete the machinery): the three upstream
addresses — the `learnharness.ai` feed, the upstream security-advisory form and
the upstream credits list — are deleted, along with a fourth the audit missed,
`communityListingReport`'s upstream issue form, and the "README licenses" link
that pointed at the same host. The catalog now takes an optional `feedUrl`
(`createCommunityPluginCatalog`) and this build passes none, so Browse answers
503 "No community plugin catalogue is configured in this build." and contacts
nobody — pinned by a test that asserts the refusal *and* an empty fetch list.
The `community-plugin-credit` line and both reporting links left the UI; the
plugin's own Source/Plugin bugs links remain. Nothing else in `src/`,
`components/` or `app/` carries an upstream URL.

**D. Onboarding docs no longer route users into deleted screens.** Fixed
2026-12-10. `README.md:16,27` now describes the shipped app (the proxy, with
`.env.local` as the developer seam) instead of pointing at **Settings →
Providers**; `docs/custom-providers.md` and `docs/claude-code.md` open with a
"Development builds only" banner, because the provider list, the endpoint
editor, the external-CLI opt-in and the dictation engine choice all sit in a
section `settings-dialog.tsx` removes under `restricted`;
`docs/getting-started.md`'s Dictation paragraph says the same. A reader no
longer follows a path that ends in a wall.

**E. Doc/logic mismatches corrected.** Fixed 2026-12-10: the two spending
passages (`getting-started.md`, `compaction-accounting.md`) now say wallet
credits, matching `CREDITS_PER_USD`, with upstream USD named as an internal
step and unpriced turns described as "—" rather than a dollar or a zero;
`architecture.md` states that a standard-mode session pin is ignored
(`settings-resolution.ts:133`); `desktop-release.md` names `ignoro.desktop` and
no longer documents the deleted `notify-website.yml`; `release-todo.md` no
longer claims no Ignoro build is installed. The seventh item — `i18n-todo.md`'s
`v<version>` tag form — was already correct and needed nothing.

**F. AGENTS.md's own debrand exemption list vs the no-pointers rule — owner
call, not a bug.** `AGENTS.md:135-138` deliberately keeps
`learnharness-plugin-api`, the `x-learnharness-*` headers and
`skills/learnharness-plugins/`, and the docs then teach plugin authors to
`import … from "learnharness-plugin-api"` (`docs/plugin-authoring.md:106-107`).
Whether a package name is a "link pointing a user at LearnHarness" is a policy
question for the owner.

**G. The de-brand scope, ruled 2026-12-10.** Only shipped, user-visible copy and
product identity read Ignoro. Maintainer/developer docs may name upstream — an
agent learns which project that is from `AGENTS.md` — and so may the lowercase
identifiers no learner ever sees: `docs/plugin-architecture.md:101` still names
the `learnharness.ai` feed (stale about behaviour since C; accepted), the
`Symbol.for("learnharness.*")` brands, `application/x-learnharness-source`, the
`.learnharness-<id>.tmp` update temp name, the plugin package names
(`@learnharness/flashcards`, `learnharness-{coding-questions,drawing-pad,
rich-code-blocks,ui-showcase}`) and `learnharness-web` in
`scripts/sync-community-catalog.ts`. They are recorded here so the next audit
does not report them a third time. The pass itself rewrites the CamelCase
product name only, which is why these lowercase forms never needed a script
exemption.

Method note: the earlier slim-down inventory (8 unused dependencies, 6 orphaned
`docs/assets` images, 23 app-only dead exports, 33 unused i18n keys, 6
unreferenced scripts) is approved by nobody yet and stays parked.

## 9. Follow-ups handed over from `ignoro-billing` (2026-12-10)

Both were tracked there (`docs/ops/launch-gaps.md` 13/15,
`docs/ops/open-steps.md`) as belonging to THIS repo.

**a) In-app AI-generated-output notice — done.** The billing dashboard footer
already said answers are AI-generated and can be wrong; the app, where answers
actually appear, had nothing. Owner ruling on placement: directly **under the
composer**, visible for the whole conversation. `ChatSessionComposer` renders it
inside the dock shell (`data-testid="ai-output-notice"`), keyed as
`chat.aiNotice` in `en.ts` and `it.ts` — "Answers are AI-generated and can be
wrong. Check anything important." / "Le risposte sono generate dall'IA e possono
essere errate. Verifica ciò che conta." Pinned by `tests/ai-notice.test.tsx`
(both languages, direct sibling of the composer, no control inside it). It is
text only: no link, no dismissal, no per-message repetition.

**b) `/download` link verification — blocked, nothing to check yet.**
`ignoro-billing`'s `static/download.html` has three buttons — *Scarica per
Windows / macOS / Linux* — all pointing at
`https://github.com/FreshMedlar/Ignoro/releases`. Verified 2026-12-10 via the
GitHub API: **0 releases** exist, so all three land on an empty releases page
(only the tag `v0.8.0-ignoro.1` exists, from the unshipped draft).

One correction to the hand-over note: it says CI is blocked by the Actions
allowlist, but `docs/release-todo.md` §1 records that as **resolved and
verified** on 2026-12-07 (`allowed_actions: all`). The open blocker is §2 — the
`mac-arm64` job never being assigned a runner — plus the re-versioning decision.

Checklist for the day the first `v0.8.0-ignoro.n` publishes:
1. `curl -s https://api.github.com/repos/FreshMedlar/Ignoro/releases/latest`
   returns `draft: false` and 11 assets.
2. Each of the three buttons resolves (they share one URL, so this is one check
   of the page plus three of its contents): a Windows `.exe`, a macOS `.dmg`
   (arm64), and Linux `.AppImage` + `.deb`.
3. The release notes name the version and the upstream release it carries.
4. If any platform's artifact is missing, `static/download.html` in the billing
   repo must say so rather than link to a page that cannot fulfill it.

## Not our problem

The pull requests that appear in GitHub's UI from time to time belong to
`amosblomqvist/learnharness`. This fork has none — zero in any state — so they
need no action here.
