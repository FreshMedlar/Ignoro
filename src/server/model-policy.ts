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
 */

import fs from "node:fs";
import path from "node:path";
import { PATHS } from "../../config.ts";
import { piModels } from "../agent/models.ts";
import { IGNORO_PROVIDER } from "../core/auth-keys.ts";
import { firstServableId, parseModelPolicy, withPolicyModel, type ModelPolicy } from "../core/model-policy.ts";
import { STANDARD_USER_SETTINGS } from "../core/settings.ts";
import type { EffectiveSettings } from "../core/settings-resolution.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";
import { readBoundedJson } from "./custom-provider-body.ts";
import { ignoroProxyBaseUrl, readIgnoroApiKey, syncIgnoroProvider } from "./ignoro-provider.ts";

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
export async function refreshModelPolicy(): Promise<boolean> {
	const apiKey = readIgnoroApiKey();
	if (!apiKey) return false;
	const baseUrl = ignoroProxyBaseUrl();
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
	try {
		const res = await fetch(`${baseUrl}/model-policy`, {
			headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
			signal: controller.signal,
			redirect: "manual",
		});
		if (!res.ok) { await res.body?.cancel(); return false; }
		const policy = parseModelPolicy(await readBoundedJson(res, MAX_BODY_BYTES));
		if (!policy) return false;
		current = policy;
		fs.mkdirSync(path.dirname(/* turbopackIgnore: true */ POLICY_FILE), { recursive: true });
		writeFileAtomicSync(POLICY_FILE, JSON.stringify(policy));
		return true;
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
	}
}

/** The model standard mode resolves to: the first id in the chain the proxy
 *  actually carries, or undefined (nothing configured — the turn gate's 503). */
export function policyModelId(): string | undefined {
	syncIgnoroProvider();
	return firstServableId(cachedModelPolicy(), (id) => piModels().getModel(IGNORO_PROVIDER.id, id) !== undefined);
}

/**
 * Overlay the policy onto the resolved settings (standard mode only).
 * EVERY slot and EVERY background role runs on the same model: the ordered
 * list is the whole policy, so auxiliary work cannot drift to a model the
 * server did not name. Dev mode (STANDARD_USER_SETTINGS off) is untouched —
 * it keeps its own slots and picker.
 */
export function applyModelPolicy(base: EffectiveSettings): EffectiveSettings {
	if (!STANDARD_USER_SETTINGS) return base;
	const id = policyModelId();
	return id ? withPolicyModel(base, id) : base;
}
