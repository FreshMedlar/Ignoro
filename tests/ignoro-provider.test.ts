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
			assert.ok(ignoroModels.some((m) => m.id === "deepseek-v4-pro" && m.reasoning));
			for (const model of ignoroModels) {
				assert.equal(model.cost, null, "billing/pricing must never live in the app");
			}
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
