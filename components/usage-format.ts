/**
 * Money/token presentation helpers (wave-4 observability UI) — shared by the
 * activity dock and the stats bar. Pure; exported for tests.
 *
 * Usage money is displayed in Ignoro wallet credits, the same unit the billing
 * dashboard sells and drains (100,000 credits = €1 of wallet): the estimate is
 * inferred upstream USD (Pi's catalog) and the Ignoro proxy charges the wallet
 * at USD_TO_EUR_RATE (0.95) × PRICE_MULTIPLIER (2.0, off-peak) — hence 190,000
 * credits per upstream dollar. KEEP IN SYNC with ignoro-billing (see its
 * AGENTS.md): this constant follows its `USD_TO_EUR_RATE` / `PRICE_MULTIPLIER`,
 * and the ignoro model seeds in `src/server/ignoro-provider.ts` mirror its
 * per-model rates — if the proxy's margin or DeepSeek's prices change, all
 * three move together. Peak-window turns cost 2× this estimate; the proxy's
 * micro-EUR rounding adds cent-level noise. An estimate, never an invoice.
 */
const CREDITS_PER_USD = 190_000;

/** Estimated wallet-credit drain: `$0.004` → "760 credits". Sub-credit stays
 * honest as "<1 credit"; a KNOWN zero renders "0 credits" — distinct from the
 * "—" the unknown/unpriced path shows. */
export function formatCredits(dollars: number): string {
	const credits = Math.round(dollars * CREDITS_PER_USD);
	if (credits < 1) return dollars > 0 ? "<1 credit" : "0 credits";
	if (credits === 1) return "1 credit";
	return `${formatTokens(credits)} credits`;
}

export function planCostLabel(dollars: number | null, subscription: boolean | string | readonly string[] | undefined, format = formatCredits): string {
	const labels = subscription === true ? ["ChatGPT"] : typeof subscription === "string" ? [subscription] : Array.isArray(subscription) ? [...new Set(subscription)] : [];
	return [...(dollars === null ? [] : [format(dollars)]), ...labels].join(" + ") || "—";
}

/** 38000 → "38k", 1234567 → "1.2M" — trimmed, never "38.0k". The M threshold
 * sits below 1e6 so the k-band never rounds past "1000k" (999,950 → "1M"). */
export function formatTokens(n: number): string {
	if (n >= 999_950) return `${+(n / 1e6).toFixed(1)}M`;
	if (n >= 1e3) return `${+(n / 1e3).toFixed(1)}k`;
	return String(n);
}

/** Split a provider-qualified stamp "provider:id" (the usage contracts'
 *  qualification, model-slots wave 2026-09-20) into its two coordinates.
 *  No colon = no provider qualification (a bare catalog id). */
export function splitQualified(id: string): { provider: string | null; id: string } {
	const colon = id.indexOf(":");
	if (colon === -1) return { provider: null, id };
	return { provider: id.slice(0, colon), id: id.slice(colon + 1) };
}

/** Model-only labels omit the vendor path, never versions, dates or variants.
 * Only usage callers pass `qualified`: a bare catalog id's colon belongs to
 * the model (e.g. :free), not a provider. Usage retains its provider suffix. */
export function prettyModel(id: string, qualified = false): string {
	const { provider, id: bare } = qualified ? splitQualified(id) : { provider: null, id };
	const short = bare.includes("/") ? bare.slice(bare.lastIndexOf("/") + 1) : bare;
	return provider ? `${short} · ${provider}` : short;
}