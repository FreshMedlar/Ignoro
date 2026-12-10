import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, describe, it } from "node:test";

const testData = fs.mkdtempSync(path.join(os.tmpdir(), "ignoro-provider-test-"));
process.env.LH_DATA_DIR = testData;
process.env.LH_AUTH_FILE = path.join(testData, "auth.json");
after(() => fs.rmSync(testData, { recursive: true, force: true }));

const { IGNORO_PROVIDER, resolveIgnoroBaseUrl } = await import("../src/core/auth-keys.ts");
const { deleteKey, isWritableAuthKey, providerKeyPresent, saveKey } = await import("../src/server/keys.ts");
const { catalogProviders, modelCatalog } = await import("../src/server/model-catalog.ts");
const { ignoroProxyBaseUrl, syncIgnoroProvider } = await import("../src/server/ignoro-provider.ts");
const { callCost } = await import("../src/server/pricing.ts");
const { piModels } = await import("../src/agent/models.ts");

describe("Ignoro token proxy provider", () => {
	it("defaults base URL to the hosted service and rejects malformed URLs", () => {
		assert.equal(resolveIgnoroBaseUrl(undefined), "https://api.magistro.education/v1");
		assert.equal(resolveIgnoroBaseUrl("https://api.ignoro.example/v1/"), "https://api.ignoro.example/v1");
		assert.equal(resolveIgnoroBaseUrl("ftp://invalid.example/v1"), "https://api.magistro.education/v1");
		assert.equal(resolveIgnoroBaseUrl("https://user:pass@evil.example/v1"), "https://api.magistro.education/v1");
	});

	it("registers ignoro provider when IGNORO_API_KEY is saved and unregisters on delete", async () => {
		assert.equal(isWritableAuthKey(IGNORO_PROVIDER.envVar), true);
		const prevBase = process.env.IGNORO_API_BASE_URL;
		const prevKey = process.env.IGNORO_API_KEY;
		delete process.env.IGNORO_API_KEY;
		delete process.env.IGNORO_API_BASE_URL;
		syncIgnoroProvider();
		try {
			assert.equal(providerKeyPresent("ignoro"), false);
			assert.equal(piModels().getProvider("ignoro"), undefined);

			process.env.IGNORO_API_BASE_URL = "http://localhost:8010/v1/";
			const saved = saveKey(IGNORO_PROVIDER.envVar, "mgst_test_personal_token_123456");
			assert.equal(saved.ok, true);
			assert.equal(ignoroProxyBaseUrl(), "http://localhost:8010/v1");
			assert.equal(providerKeyPresent("ignoro"), true);

			const provider = piModels().getProvider("ignoro");
			assert.ok(provider);
			assert.equal(provider!.baseUrl, "http://localhost:8010/v1");

			const catalog = modelCatalog();
			const ignoroModels = catalog.models.filter((m) => m.provider === "ignoro");
			assert.ok(ignoroModels.some((m) => m.id === "deepseek-flash" && m.input.includes("image")));
			// The seeds mirror the proxy's catalog exactly (owner 2026-12-10:
			// only flash, plus the same model relayed by Mistral), so a dropped
			// model must not linger here and offer users a model the proxy
			// answers 400 for.
			assert.deepEqual(ignoroModels.map((m) => m.id).sort(), ["deepseek-flash", "deepseek-v4-1-flash-1017"]);
			// Upstream USD per-token rates (DeepSeek's published prices) live in
			// the app exactly like pi-ai's own catalog rates for every other
			// provider; what must stay OUT is billing logic (EUR conversion,
			// proxy margin). Zero-rate seeds made the pricer report a fake
			// "0 credits" on every usage surface.
			for (const model of ignoroModels) {
				assert.ok(model.cost && model.cost.input > 0 && model.cost.output > 0, "ignoro models must carry real upstream rates");
			}
			const flash = ignoroModels.find((m) => m.id === "deepseek-flash");
			assert.ok(flash?.cost && flash.cost.input === 0.15 && flash.cost.output === 0.6 && flash.cost.cacheRead === 0.003);
			// The pricer resolves ignoro models to REAL dollars (fake-zero regression).
			const priced = callCost({ inputTokens: 1_000_000, outputTokens: 0 }, "ignoro:deepseek-flash");
			assert.ok(priced !== null && Math.abs(priced - 0.15) < 1e-9, `1M cache-miss input tokens must price at $0.15, got ${priced}`);
			// The Mistral relay is the same upstream model at its own rate: without
			// a seed here a discovered relay row carries no rate and every relayed
			// answer renders UNPRICED.
			const relay = ignoroModels.find((m) => m.id === "deepseek-v4-1-flash-1017");
			assert.ok(relay?.cost && relay.cost.input === 0.3 && relay.cost.output === 1.2 && relay.cost.cacheRead === 0.007);
			assert.equal(relay.contextWindow, 1_048_576);
			// pi detects compatibility from the base URL, so an unknown host looks
			// like api.openai.com and gains `store: false` plus
			// `max_completion_tokens`. The Mistral relay answers 422
			// `extra_forbidden` to both, so the wire shape is pinned here.
			const wireModel = piModels().getModel("ignoro", "deepseek-v4-1-flash-1017");
			assert.deepEqual(wireModel?.compat, { supportsStore: false, maxTokensField: "max_tokens" });
			const relayPriced = callCost({ inputTokens: 1_000_000, outputTokens: 0 }, "ignoro:deepseek-v4-1-flash-1017");
			assert.ok(relayPriced !== null && Math.abs(relayPriced - 0.3) < 1e-9, `1M relayed cache-miss input tokens must price at $0.30, got ${relayPriced}`);
			assert.equal(catalogProviders().find((p) => p.id === "ignoro")?.keyPresent, true);

			deleteKey(IGNORO_PROVIDER.envVar);
			assert.equal(providerKeyPresent("ignoro"), false);
			assert.equal(piModels().getProvider("ignoro"), undefined);
		} finally {
			if (prevBase === undefined) delete process.env.IGNORO_API_BASE_URL; else process.env.IGNORO_API_BASE_URL = prevBase;
			if (prevKey === undefined) delete process.env.IGNORO_API_KEY; else process.env.IGNORO_API_KEY = prevKey;
			syncIgnoroProvider();
		}
	});
});
