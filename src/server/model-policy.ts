/**
 * THE MODEL POLICY'S SERVER HALF (server-steered models, owner 2026-12-09):
 * fetch the proxy's ordered model preference, cache it, and overlay it onto
 * the resolved settings in standard mode.
 *
 * Why a fetch at all: the proxy owns the model catalog now (it adds
 * upstreams server-side), and standard mode shows no model UI, so the app
 * must ASK what to run. The chain is honest end to end —
 *   policy list → cached last-known-good → the proxy's deepseek-flash seed
 *   → nothing (the existing 503 models_not_configured refusal).
 * A model that is not in the proxy's catalog is never selected, so nothing
 * runs on an id the server cannot serve.
 *
 * The policy also carries what the site's admin section sets per capability
 * tier and per background role — a model AND a reasoning level (owner
 * 2026-12-10). The reasoning half is why this file exists at all rather than a
 * single pinned model: a level the record sets but the overlay drops resolves
 * to `medium` downstream (`src/agent/models.ts`), so the overlay must carry it.
 */

import fs from "node:fs";
import path from "node:path";
import { PATHS } from "../../config.ts";
import { piModels } from "../agent/models.ts";
import { IGNORO_PROVIDER } from "../core/auth-keys.ts";
import { parseModelPolicy, withPolicy, type ModelPolicy } from "../core/model-policy.ts";
import { STANDARD_USER_SETTINGS } from "../core/settings.ts";
import type { EffectiveSettings } from "../core/settings-resolution.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";
import { readBoundedJson } from "./custom-provider-body.ts";
import { ignoroProxyBaseUrl, readIgnoroApiKey, syncIgnoroProvider, type IgnoroFetchOutcome } from "./ignoro-provider.ts";

const POLICY_FILE = path.join(/* turbopackIgnore: true */ PATHS.data, "model-policy.json");
const FETCH_TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 64 * 1024;

/** In-memory copy, loaded from disk once per process. */
let current: ModelPolicy | null | undefined;

/** The cached policy (memory, else the file), or null when none was ever
 *  received. Never fetches — resolution must stay synchronous. */
export function cachedModelPolicy(): ModelPolicy | null {
	if (current !== undefined) return current;
	current = null;
	try {
		current = parseModelPolicy(JSON.parse(fs.readFileSync(POLICY_FILE, "utf8")));
	} catch { /* absent or unreadable cache: no policy, the chain falls through. */ }
	return current;
}

/** GET <proxy>/model-policy. Never throws: a failure keeps the cache so an
 *  offline start still resolves. Returns whether a NEW policy landed. */
export async function refreshModelPolicy(): Promise<IgnoroFetchOutcome> {
	const apiKey = readIgnoroApiKey();
	if (!apiKey) return "unchanged";
	const baseUrl = ignoroProxyBaseUrl();
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
	try {
		const res = await fetch(`${baseUrl}/model-policy`, {
			headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
			signal: controller.signal,
			redirect: "manual",
		});
		// Same split as the catalog fetch: only a 401 says the token is dead.
		if (res.status === 401) { await res.body?.cancel(); return "unauthorized"; }
		if (!res.ok) { await res.body?.cancel(); return "failed"; }
		const policy = parseModelPolicy(await readBoundedJson(res, MAX_BODY_BYTES));
		if (!policy) return "unchanged";
		current = policy;
		fs.mkdirSync(path.dirname(/* turbopackIgnore: true */ POLICY_FILE), { recursive: true });
		writeFileAtomicSync(POLICY_FILE, JSON.stringify(policy));
		return "updated";
	} catch {
		return "failed";
	} finally {
		clearTimeout(timer);
	}
}

/** Which ids this process can serve: the policy is validated against the
 *  catalog, so a model the proxy does not carry is never selected. */
function servableModel(): (id: string) => boolean {
	syncIgnoroProvider();
	return (id) => piModels().getModel(IGNORO_PROVIDER.id, id) !== undefined;
}

/**
 * Overlay the policy onto the resolved settings (standard mode only).
 * The MODEL is the site's: its per-tier/per-role choice when it names a
 * servable one, else the ordered list's first servable entry — so no stored
 * slot survives the overlay. The REASONING level is the site's too, and falls
 * back to the record's own level (the connect-time default) when it names
 * none; the overlay never drops it, because a model-named-but-level-less slot
 * resolves to the baked order's `medium`.
 * Dev mode (STANDARD_USER_SETTINGS off) is untouched — it keeps its own slots
 * and picker.
 */
export function applyModelPolicy(base: EffectiveSettings): EffectiveSettings {
	if (!STANDARD_USER_SETTINGS) return base;
	return withPolicy(base, cachedModelPolicy(), servableModel());
}
