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

import type { ThinkingLevel } from "@earendil-works/pi-agent-core";
import { IGNORO_PROVIDER } from "./auth-keys.ts";
import { BACKGROUND_MODEL_ROLES, MODEL_SLOTS, THINKING_LEVELS, type BackgroundModelRole, type ModelSlotName } from "./settings.ts";
import type { EffectiveSettings, EffectiveSlot } from "./settings-resolution.ts";

/** What the site's admin section sets for ONE tier or one background role:
 *  each field independent (owner 2026-12-10). An absent `model` rides the
 *  ordered list; an absent `reasoning` keeps the record's own level, which is
 *  the connect-time default — never the baked order. */
export interface PolicyTarget {
	/** A model id the proxy serves. */
	model?: string;
	/** The reasoning level the site chose for this tier/role. */
	reasoning?: ThinkingLevel;
}

/** The proxy's answer: an ordered preference list plus, additively, the
 *  per-tier and per-role models and reasoning. Version 1 throughout — the
 *  additions are optional, so an older harness reads `models` and ignores
 *  them (see both repos' AGENTS.md: bump only on a breaking change). */
export interface ModelPolicy {
	version: 1;
	/** Model ids in preference order — first servable wins. */
	models: string[];
	/** Per capability tier: the server's own tiers, never user-visible. */
	slots?: Partial<Record<ModelSlotName, PolicyTarget>>;
	/** Per background role — the conversation pair is not here: prober and
	 *  teacher ride the strong slot (ROLE_SLOT), so a role target is only for
	 *  the roles BACKGROUND_MODEL_ROLES names. */
	roles?: Partial<Record<BackgroundModelRole, PolicyTarget>>;
}

/** The last resort when the proxy names nothing servable: the same upstream
 *  model reached through the Mistral relay (France), so a policy that never
 *  arrived cannot silently route the user to the China-hosted provider (owner,
 *  2026-12-12). It resolves only when the proxy catalog actually carries it (see
 *  firstServableId) — never a phantom default. */
export const MODEL_POLICY_FALLBACK_ID = "deepseek-v4-1-flash-1017";

/** Bounded, path-safe model id (the same shape the remote catalog accepts). */
const MODEL_ID = /^[\w.~:@-]+(?:\/[\w.~:@-]+)*$/;

export function isModelId(value: unknown): value is string {
	return typeof value === "string" && value.length > 0 && value.length <= 256 && MODEL_ID.test(value) && !value.split("/").some((part) => part === "." || part === "..");
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const isThinkingLevel = (value: unknown): value is ThinkingLevel =>
	typeof value === "string" && (THINKING_LEVELS as readonly string[]).includes(value);

/** One tier/role entry. Each field is independent and an unusable one is
 *  DROPPED, never a reason to refuse the whole policy: a typo in one role must
 *  not strand every slot on the refusal path. An entry with nothing usable
 *  left is absent, so the record supplies that half as if it were unnamed. */
function parseTarget(raw: unknown): PolicyTarget | undefined {
	if (!isRecord(raw)) return undefined;
	const target: PolicyTarget = {};
	if (isModelId(raw.model)) target.model = raw.model;
	if (isThinkingLevel(raw.reasoning)) target.reasoning = raw.reasoning;
	return target.model === undefined && target.reasoning === undefined ? undefined : target;
}

/** A named map of targets; unknown keys are ignored (the harness's own
 *  vocabulary wins over anything the site invents). */
function parseTargets<K extends string>(raw: unknown, keys: readonly K[]): Partial<Record<K, PolicyTarget>> | undefined {
	if (!isRecord(raw)) return undefined;
	const out: Partial<Record<K, PolicyTarget>> = {};
	for (const key of keys) {
		const target = parseTarget(raw[key]);
		if (target) out[key] = target;
	}
	return Object.keys(out).length ? out : undefined;
}

/**
 * Validate the endpoint's body. Anything malformed resolves to null — the
 * caller then keeps the cached policy, exactly as if the fetch had failed.
 * A list with no usable id is NOT a policy: an empty answer must never
 * silently unset every model. The per-tier/per-role targets are additive and
 * optional, so a v1 body without them parses to exactly today's policy.
 */
export function parseModelPolicy(raw: unknown): ModelPolicy | null {
	if (!isRecord(raw)) return null;
	if (raw.version !== 1) return null;
	if (!Array.isArray(raw.models)) return null;
	const models = [...new Set(raw.models.filter(isModelId))];
	if (!models.length) return null;
	const slots = parseTargets(raw.slots, MODEL_SLOTS);
	const roles = parseTargets(raw.roles, BACKGROUND_MODEL_ROLES);
	return {
		version: 1,
		models,
		...(slots ? { slots } : {}),
		...(roles ? { roles } : {}),
	};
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
 * Overlay the policy onto the resolved settings (standard mode only, called by
 * src/server/model-policy.ts). Pure: the caller supplies which ids the proxy
 * can actually serve.
 *
 * The MODEL always comes from the site: an explicit tier/role target when it
 * names a servable id, else the ordered list's first servable entry — so no
 * stored slot survives, and auxiliary work cannot drift to an unnamed model.
 * The REASONING level comes from the site when it names one and otherwise the
 * record's own level stands (the connect-time default); it is NEVER dropped,
 * because a slot that names a model but no level resolves to the baked
 * DEFAULT_THINKING_ORDER — `medium` — which is what owner ruling 2026-12-10
 * fixed. `cacheRetention` rides along untouched for the same reason.
 *
 * A background role the policy does not name keeps its own override: with the
 * tiers pinned it resolves through its slot like everything else, so naming
 * only the tiers is a complete policy.
 */
export function withPolicy(base: EffectiveSettings, policy: ModelPolicy | null, servable: (id: string) => boolean): EffectiveSettings {
	const fallback = firstServableId(policy, servable);
	const modelFor = (target: PolicyTarget | undefined): string | undefined =>
		target?.model !== undefined && servable(target.model) ? target.model : fallback;

	let resolved = false;
	const slots = {} as Record<ModelSlotName, EffectiveSlot | null>;
	for (const name of MODEL_SLOTS) {
		const target = policy?.slots?.[name];
		const baseSlot = base.models[name];
		const id = modelFor(target);
		if (id === undefined) { slots[name] = baseSlot; continue; }
		resolved = true;
		const thinkingLevel = target?.reasoning ?? baseSlot?.thinkingLevel;
		slots[name] = {
			provider: MODEL_POLICY_PROVIDER,
			id,
			...(thinkingLevel !== undefined ? { thinkingLevel } : {}),
			...(baseSlot?.cacheRetention !== undefined ? { cacheRetention: baseSlot.cacheRetention } : {}),
		};
	}

	const roles = { ...base.agent.models };
	for (const role of BACKGROUND_MODEL_ROLES) {
		const target = policy?.roles?.[role];
		if (!target) continue;
		const id = modelFor(target);
		if (id === undefined) continue;
		resolved = true;
		const thinkingLevel = target.reasoning ?? roles[role]?.thinkingLevel;
		roles[role] = {
			provider: MODEL_POLICY_PROVIDER,
			id,
			...(thinkingLevel !== undefined ? { thinkingLevel } : {}),
		};
	}

	// Nothing the proxy serves and nothing the site named: the record stands
	// untouched, which is the existing 503 models_not_configured path.
	if (!resolved) return base;
	return { ...base, models: slots, agent: { ...base.agent, models: roles } };
}
