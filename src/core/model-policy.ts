/**
 * THE STANDARD-MODE MODEL POLICY (server-steered models, owner 2026-12-09).
 *
 * Standard mode shows no model surface at all: no pill, no slots, no
 * provider editor. The app asks the Ignoro proxy which models it wants
 * (GET /v1/model-policy, an ORDERED preference list — free models first)
 * and runs EVERY slot and background role on the first entry it can
 * actually serve. Order IS the policy: changing it is a server edit, never
 * a client release.
 *
 * PURE/browser-safe: parsing, the chain order and the first-servable pick.
 * The fetch, the cache file and the settings overlay live in
 * src/server/model-policy.ts.
 */

import { IGNORO_PROVIDER } from "./auth-keys.ts";
import { BACKGROUND_MODEL_ROLES, type ModelSlotName } from "./settings.ts";
import type { EffectiveSettings } from "./settings-resolution.ts";

/** The proxy's answer: an ordered preference list, one list for everything. */
export interface ModelPolicy {
	version: 1;
	/** Model ids in preference order — first servable wins. */
	models: string[];
}

/** The last resort when the proxy names nothing servable: the proxy's own
 *  cheap default. It resolves only when the proxy catalog actually carries
 *  it (see firstServableId) — never a phantom default. */
export const MODEL_POLICY_FALLBACK_ID = "deepseek-flash";

/** Bounded, path-safe model id (the same shape the remote catalog accepts). */
const MODEL_ID = /^[\w.~:@-]+(?:\/[\w.~:@-]+)*$/;

export function isModelId(value: unknown): value is string {
	return typeof value === "string" && value.length > 0 && value.length <= 256 && MODEL_ID.test(value) && !value.split("/").some((part) => part === "." || part === "..");
}

/**
 * Validate the endpoint's body. Anything malformed resolves to null — the
 * caller then keeps the cached policy, exactly as if the fetch had failed.
 * A list with no usable id is NOT a policy: an empty answer must never
 * silently unset every model.
 */
export function parseModelPolicy(raw: unknown): ModelPolicy | null {
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
	const record = raw as Record<string, unknown>;
	if (record.version !== 1) return null;
	if (!Array.isArray(record.models)) return null;
	const models = [...new Set(record.models.filter(isModelId))];
	return models.length ? { version: 1, models } : null;
}

/**
 * The resolution chain: the policy's own order, then the compiled fallback
 * (appended only when the policy omits it). Pure — the caller decides which
 * ids the proxy can serve.
 */
export function policyChain(policy: ModelPolicy | null): string[] {
	const models = policy?.models ?? [];
	return models.includes(MODEL_POLICY_FALLBACK_ID) ? [...models] : [...models, MODEL_POLICY_FALLBACK_ID];
}

/** The first id in the chain the caller can serve, or undefined when the
 *  chain is exhausted — the honest "not configured" answer, never a guess. */
export function firstServableId(policy: ModelPolicy | null, servable: (id: string) => boolean): string | undefined {
	return policyChain(policy).find(servable);
}

/** The provider every policy model rides: the proxy serves them all under
 *  its own OpenAI-compatible id, so a slot names {provider, id} the ordinary
 *  way and nothing downstream needs a special case. */
export const MODEL_POLICY_PROVIDER = IGNORO_PROVIDER.id;

/**
 * Overlay one model onto EVERY slot and background role. Pure: the server
 * resolves WHICH id (policy → cache → fallback → nothing) and this makes the
 * settings say it. A single model is the whole point — the server's list is
 * the only opinion, so auxiliary work cannot drift to an unnamed model.
 */
export function withPolicyModel(base: EffectiveSettings, id: string): EffectiveSettings {
	const slot = { provider: MODEL_POLICY_PROVIDER, id };
	const roles = { ...base.agent.models };
	for (const role of BACKGROUND_MODEL_ROLES) roles[role] = { ...slot };
	const slots = {} as Record<ModelSlotName, typeof slot>;
	for (const name of ["strong", "cheap", "vision"] as const) slots[name] = { ...slot };
	return { ...base, models: slots, agent: { ...base.agent, models: roles } };
}
