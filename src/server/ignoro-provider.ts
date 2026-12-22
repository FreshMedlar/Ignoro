/**
 * Ignoro token proxy provider (Phase 1 step 6): routes LLM calls to the
 * separate Ignoro OpenAI-compatible proxy (`IGNORO_API_BASE_URL`, default
 * the hosted service `https://api.magistro.education/v1`) using the user's
 * personal `IGNORO_API_KEY`.
 * No billing logic or secrets are embedded in the distributed app.
 */

import fs from "node:fs";
import path from "node:path";
import { createProvider, type Api, type Model } from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { PATHS } from "../../config.ts";
import { piModels } from "../agent/models.ts";
import { IGNORO_PROVIDER, resolveIgnoroBaseUrl } from "../core/auth-keys.ts";
import { authStore } from "../store/auth.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";
import { readBoundedJson } from "./custom-provider-body.ts";

interface IgnoroModelSeed {
	id: string;
	name: string;
	contextWindow: number;
	maxTokens: number;
	reasoning: boolean;
	input: ("text" | "image")[];
	/** Upstream USD per 1M tokens: cache-MISS input, output, cache-HIT read.
	 * Zero-rate seeds made the pricer report a "priced $0" — a fake zero on
	 * every usage surface — so the seeds carry the real published rates. */
	cost: { input: number; output: number; cacheRead: number; cacheWrite: number };
}

// Upstream rates are DeepSeek's published off-peak USD per 1M tokens, verified
// 2026-11-24 against api-docs.deepseek.com — a mirror of ignoro-billing's
// DEFAULT_MODELS (app/pricing.py). The usage display multiplies inferred
// upstream USD by CREDITS_PER_USD (components/usage-format.ts) = the proxy's
// USD_TO_EUR_RATE × PRICE_MULTIPLIER × 100,000 credits/€. All three move
// together; see both repos' AGENTS.md.
const IGNORO_MODELS: readonly IgnoroModelSeed[] = [
	{
		id: "deepseek-flash",
		name: "DeepSeek V4.1 Flash (Ignoro)",
		contextWindow: 1_000_000,
		maxTokens: 384_000,
		reasoning: true,
		input: ["text", "image"],
		cost: { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0 },
	},
	{
		// The same upstream model reached through Mistral, with its own rate
		// (the proxy's second pool entry). Rates exist ONLY here: a discovered
		// model with no seed is UNPRICED, so omitting this entry would render
		// every relayed answer as unpriced in the stats surface.
		id: "deepseek-v4-1-flash-1017",
		name: "DeepSeek V4.1 Flash (Mistral)",
		contextWindow: 1_048_576,
		maxTokens: 384_000,
		reasoning: true,
		input: ["text", "image"],
		cost: { input: 0.3, output: 1.2, cacheRead: 0.007, cacheWrite: 0 },
	},
];

export function readIgnoroApiKey(): string | undefined {
	const raw = process.env.LH_IGNORE_ENV_KEYS === "1"
		? authStore.authVars()[IGNORO_PROVIDER.envVar]
		: process.env[IGNORO_PROVIDER.envVar] ?? authStore.authVars()[IGNORO_PROVIDER.envVar];
	const trimmed = raw?.trim();
	return trimmed || undefined;
}

export function ignoroProxyBaseUrl(): string {
	return resolveIgnoroBaseUrl(process.env[IGNORO_PROVIDER.baseUrlEnvVar]);
}

function toIgnoroModel(seed: IgnoroModelSeed, baseUrl: string): Model<Api> {
	return {
		id: seed.id,
		name: seed.name,
		api: "openai-completions",
		provider: IGNORO_PROVIDER.id,
		baseUrl,
		reasoning: seed.reasoning,
		input: [...seed.input],
		cost: seed.cost,
		contextWindow: seed.contextWindow,
		maxTokens: seed.maxTokens,
		type: "chat",
		// The proxy is not OpenAI, and pi detects compatibility from the base
		// URL: an unrecognised host is treated as api.openai.com, which adds
		// `store: false` and renames the output cap to `max_completion_tokens`.
		// The Mistral relay rejects unknown fields outright (HTTP 422
		// `extra_forbidden`), and DeepSeek silently ignored the cap instead of
		// applying it. Say what the proxy actually speaks.
		compat: {
			supportsStore: false,
			maxTokensField: "max_tokens",
		},
	};
}

let lastFingerprint: string | undefined;

// ─── The proxy's LIVE catalog (server-steered models, owner 2026-12-09) ──────
// The proxy owns which models exist (it adds upstreams there, e.g. SubQ), so
// the seeds above are only the compiled fallback: the provider's model list is
// whatever `GET <base>/models` last reported, cached so an offline start still
// resolves. A new server-side model then needs no client release, and the
// standard-mode model policy can name it.

const DISCOVERY_FILE = path.join(/* turbopackIgnore: true */ PATHS.data, "ignoro-models.json");

let discovered: readonly IgnoroModelSeed[] | undefined;
let discoveryLoaded = false;

/** Rates are known only for the seeds above; a discovered model without a
 *  seed rate is UNPRICED, never a "$0.00" claim (see toModelDto). */
export function ignoroPricedModelIds(): ReadonlySet<string> {
	return new Set(IGNORO_MODELS.map((seed) => seed.id));
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** Positive integer or absent. */
function positiveInt(value: unknown): number | undefined {
	return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

/** One seed from an endpoint row, or undefined when the row has no usable id. */
function seedFromRow(row: unknown): IgnoroModelSeed | undefined {
	if (!isRecord(row) || typeof row.id !== "string" || !row.id.trim()) return undefined;
	const id = row.id.trim();
	const known = IGNORO_MODELS.find((seed) => seed.id === id);
	const input = Array.isArray(row.input_modalities) && row.input_modalities.includes("image") ? ["text", "image"] : ["text"];
	return {
		id,
		name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : known?.name ?? id,
		contextWindow: positiveInt(row.context_length) ?? known?.contextWindow ?? 128_000,
		maxTokens: positiveInt(row.max_output_tokens) ?? known?.maxTokens ?? 8_192,
		reasoning: typeof row.reasoning === "boolean" ? row.reasoning : Boolean(known?.reasoning),
		input: input as ("text" | "image")[],
		// Unknown rates stay at zero internally and are projected as unpriced.
		cost: known?.cost ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	};
}

/** The cached catalog, read once per process (a malformed file is ignored). */
function loadDiscovery(): readonly IgnoroModelSeed[] | undefined {
	if (discoveryLoaded) return discovered;
	discoveryLoaded = true;
	try {
		const parsed: unknown = JSON.parse(fs.readFileSync(DISCOVERY_FILE, "utf8"));
		if (isRecord(parsed) && parsed.version === 1 && Array.isArray(parsed.models)) {
			const models = parsed.models.map(seedFromRow).filter((seed): seed is IgnoroModelSeed => seed !== undefined);
			discovered = models.length ? models : undefined;
		}
	} catch { /* absent or unreadable cache: the compiled seeds still serve. */ }
	return discovered;
}

/** The models the provider registers: the discovered catalog, else the seeds.
 *  These carry OUR published upstream rates (USD per 1M tokens) — the single
 *  source the usage display and its tests read, never pi's catalogue, whose
 *  own prices drift between releases and are not what our proxy bills. */
export function ignoroModelSeeds(): readonly IgnoroModelSeed[] {
	return loadDiscovery() ?? IGNORO_MODELS;
}

export function hasIgnoroApiKey(): boolean {
	return readIgnoroApiKey() !== undefined;
}

/** What one proxy fetch did. `unauthorized` is deliberately separate from
 *  `failed`: a 401 means the stored token is dead (it was rotated by a connect
 *  elsewhere) and the user must sign in again, while a 5xx, a timeout or a
 *  truncation means the token may be perfectly good. Only the first may clear
 *  a key (owner, 2026-12-12). */
export type IgnoroFetchOutcome = "updated" | "unchanged" | "unauthorized" | "failed";

/** Fetch `GET <base>/models` and republish the provider. Best-effort by
 *  design: a failure keeps the previous catalog (or the seeds) and never
 *  throws at the caller — models must not fail to resolve because the
 *  network blipped. */
export async function refreshIgnoroModels(): Promise<IgnoroFetchOutcome> {
	const apiKey = readIgnoroApiKey();
	if (!apiKey) return "unchanged";
	const baseUrl = ignoroProxyBaseUrl();
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 10_000);
	try {
		const res = await fetch(`${baseUrl}/models`, {
			headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
			signal: controller.signal,
			redirect: "manual",
		});
		if (res.status === 401) { await res.body?.cancel(); return "unauthorized"; }
		if (!res.ok) { await res.body?.cancel(); return "failed"; }
		const body: unknown = await readBoundedJson(res, 2 * 1024 * 1024);
		const rows = isRecord(body) && Array.isArray(body.data) ? body.data : Array.isArray(body) ? body : null;
		if (!rows) return "unchanged";
		const models = rows.slice(0, 500).map(seedFromRow).filter((seed): seed is IgnoroModelSeed => seed !== undefined);
		if (!models.length) return "unchanged";
		discovered = models;
		discoveryLoaded = true;
		const text = JSON.stringify({ version: 1, models });
		fs.mkdirSync(path.dirname(/* turbopackIgnore: true */ DISCOVERY_FILE), { recursive: true });
		writeFileAtomicSync(DISCOVERY_FILE, text);
		syncIgnoroProvider();
		return "updated";
	} catch {
		return "failed";
	} finally {
		clearTimeout(timer);
	}
}

/** Register or update the `ignoro` provider in `piModels()` when `IGNORO_API_KEY` is present. */
export function syncIgnoroProvider(): void {
	const models = piModels();
	const apiKey = readIgnoroApiKey();
	const baseUrl = ignoroProxyBaseUrl();
	const seeds = ignoroModelSeeds();
	const fingerprint = JSON.stringify([Boolean(apiKey), apiKey ?? "", baseUrl, seeds.map((seed) => seed.id)]);
	if (fingerprint === lastFingerprint && (Boolean(apiKey) === (models.getProvider(IGNORO_PROVIDER.id) !== undefined))) {
		return;
	}
	if (!apiKey) {
		models.deleteProvider(IGNORO_PROVIDER.id);
		lastFingerprint = fingerprint;
		return;
	}
	models.setProvider(
		createProvider<Api>({
			id: IGNORO_PROVIDER.id,
			name: IGNORO_PROVIDER.label,
			baseUrl,
			auth: {
				apiKey: {
					name: `${IGNORO_PROVIDER.label} API key`,
					resolve: async () => ({
						auth: { apiKey: readIgnoroApiKey() ?? apiKey },
						source: IGNORO_PROVIDER.envVar,
					}),
				},
			},
			models: seeds.map((seed) => toIgnoroModel(seed, baseUrl)),
			api: openAICompletionsApi(),
		}),
	);
	lastFingerprint = fingerprint;
}
