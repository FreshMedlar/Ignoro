/** Fork-owned test seams.
 *
 * Two things this fork does differently from upstream keep surfacing as broken
 * fixtures, and both are deliberate, so they live here once instead of being
 * re-derived in every suite:
 *
 * - **Models come from the token proxy, not from pi's catalogue.** Costs are
 *   OUR published rates (`ignoroModelSeeds()` mirrors ignoro-billing), and the
 *   `ignoro` provider is registered only while a key is present. Pricing tests
 *   must never assert a pi catalogue rate: pi re-prices models between
 *   releases and none of those numbers is what our proxy bills.
 * - **Standard mode ignores a chat record's model pin** (owner 2026-12-10):
 *   `resolveConversationSpec` runs the settings record's strong slot. A
 *   fixture that pins a model on the chat and expects a turn to run gets the
 *   503 `models_not_configured` refusal instead.
 *
 * Everything here uses dynamic imports on purpose: a static import of
 * `config.ts` or the settings store would load the data directory before a
 * suite has set `LH_DATA_DIR`, which is the trap documented in AGENTS.md.
 */

/** The seed the priced fixtures use: the EU relay, our compiled fallback. */
export const RELAY_MODEL_ID = "deepseek-v4-1-flash-1017";

export interface IgnoroSeed {
	id: string;
	cost: { input: number; output: number; cacheRead: number; cacheWrite: number };
}

/** One of our published seeds, with its upstream USD rates per 1M tokens. */
export async function ignoroSeed(id: string = RELAY_MODEL_ID): Promise<IgnoroSeed> {
	const { ignoroModelSeeds } = await import("../src/server/ignoro-provider.ts");
	const seed = ignoroModelSeeds().find((model) => model.id === id);
	if (!seed) throw new Error(`No ignoro seed named ${id} (seeds: ${ignoroModelSeeds().map((m) => m.id).join(", ")})`);
	return seed as IgnoroSeed;
}

/** `provider:id` for one of our seeds. */
export function ignoroModelRef(seed: Pick<IgnoroSeed, "id">): string {
	return `ignoro:${seed.id}`;
}

/** Upstream USD for `input`/`output`/`cacheRead` tokens at a seed's rates. */
export function seedCost(seed: Pick<IgnoroSeed, "cost">, tokens: { input?: number; output?: number; cacheRead?: number }): number {
	const { input = 0, output = 0, cacheRead = 0 } = tokens;
	return (input * seed.cost.input + output * seed.cost.output + cacheRead * seed.cost.cacheRead) / 1_000_000;
}

/** Register the `ignoro` provider for the duration of `fn`, then put the
 *  previous key back and re-sync. Mirrors what the connect callback does. */
export async function withIgnoroProvider<T>(fn: () => T | Promise<T>, key = "test-key"): Promise<T> {
	const { syncIgnoroProvider } = await import("../src/server/ignoro-provider.ts");
	const previous = process.env.IGNORO_API_KEY;
	process.env.IGNORO_API_KEY = key;
	syncIgnoroProvider();
	try {
		return await fn();
	} finally {
		if (previous === undefined) delete process.env.IGNORO_API_KEY;
		else process.env.IGNORO_API_KEY = previous;
		syncIgnoroProvider();
	}
}

/** Point the strong slot at `model` — what a standard-mode run actually reads. */
export async function configureStrongSlot(model: { provider: string; id: string }, extra: Record<string, unknown> = {}): Promise<void> {
	const { writeSettings } = await import("../src/store/settings.ts");
	writeSettings({ ...extra, models: { strong: { model, reasoning: "medium" } } });
}
