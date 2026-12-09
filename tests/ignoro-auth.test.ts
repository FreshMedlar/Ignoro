import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, describe, it } from "node:test";

const testData = fs.mkdtempSync(path.join(os.tmpdir(), "ignoro-auth-test-"));
process.env.LH_DATA_DIR = testData;
process.env.LH_AUTH_FILE = path.join(testData, "auth.json");
after(() => fs.rmSync(testData, { recursive: true, force: true }));

const { IGNORO_PROVIDER, resolveIgnoroWebUrl } = await import("../src/core/auth-keys.ts");
const { subscribe } = await import("../src/core/events.ts");
const { STANDARD_IGNORO_SLOT_DEFAULTS } = await import("../src/core/settings.ts");
const { beginIgnoroConnect, completeIgnoroConnect, ensureStandardIgnoroModels } = await import("../src/server/ignoro-auth.ts");
const { deleteKey, providerKeyPresent } = await import("../src/server/keys.ts");
const { readSettings, writeSettings } = await import("../src/store/settings.ts");
const { syncIgnoroProvider } = await import("../src/server/ignoro-provider.ts");

describe("Ignoro browser-redirect auth flow", () => {
	it("derives the billing web URL by stripping trailing /v1", () => {
		assert.equal(resolveIgnoroWebUrl(undefined), "https://api.magistro.education");
		assert.equal(resolveIgnoroWebUrl("http://127.0.0.1:8000/v1/"), "http://127.0.0.1:8000");
		assert.equal(resolveIgnoroWebUrl("https://api.ignoro.example/v1"), "https://api.ignoro.example");
	});

	it("issues a one-time state, rejects invalid/reused states, persists key, seeds deepseek-flash low, and emits ignoro-connected", () => {
		const prevBase = process.env.IGNORO_API_BASE_URL;
		const prevKey = process.env.IGNORO_API_KEY;
		delete process.env.IGNORO_API_KEY;
		process.env.IGNORO_API_BASE_URL = "https://billing.ignoro.example/v1";
		syncIgnoroProvider();

		const events: string[] = [];
		const off = subscribe((ev) => {
			if (ev.type === "ignoro-connected") events.push(ev.type);
		});

		try {
			const { state, authUrl } = beginIgnoroConnect("http://localhost:3000");
			const parsed = new URL(authUrl);
			assert.equal(parsed.origin, "https://billing.ignoro.example");
			assert.equal(parsed.pathname, "/app", "the connect flow lives on the dashboard page, not the landing page");
			assert.equal(parsed.searchParams.get("connect"), "1");
			assert.equal(parsed.searchParams.get("redirect_uri"), "http://localhost:3000/api/auth/ignoro/callback");
			assert.equal(parsed.searchParams.get("state"), state);

			assert.equal(completeIgnoroConnect("wrong-state", "mgst_valid_token_123456").ok, false);
			assert.equal(providerKeyPresent("ignoro"), false);

			const badToken = completeIgnoroConnect(state, "short");
			assert.equal(badToken.ok, false);
			// State is consumed one-time so replays fail
			assert.equal(completeIgnoroConnect(state, "mgst_valid_token_123456").ok, false);

			const next = beginIgnoroConnect("http://127.0.0.1:4123");
			const ok = completeIgnoroConnect(next.state, "mgst_valid_token_123456");
			assert.equal(ok.ok, true);
			assert.equal(providerKeyPresent("ignoro"), true);
			assert.deepEqual(events, ["ignoro-connected"]);

			const stored = readSettings();
			assert.deepEqual(stored?.models, STANDARD_IGNORO_SLOT_DEFAULTS);

			// Existing slot overrides are preserved when ensuring defaults
			writeSettings({
				version: 1,
				models: {
					strong: { model: { provider: "ignoro", id: "deepseek-v4-pro" }, thinkingLevel: "medium" },
				},
			});
			ensureStandardIgnoroModels();
			const merged = readSettings();
			assert.deepEqual(merged?.models?.strong, {
				model: { provider: "ignoro", id: "deepseek-v4-pro" },
				thinkingLevel: "medium",
			});
			assert.deepEqual(merged?.models?.cheap, STANDARD_IGNORO_SLOT_DEFAULTS.cheap);
			assert.deepEqual(merged?.models?.vision, STANDARD_IGNORO_SLOT_DEFAULTS.vision);

			deleteKey(IGNORO_PROVIDER.envVar);
		} finally {
			off();
			if (prevBase === undefined) delete process.env.IGNORO_API_BASE_URL; else process.env.IGNORO_API_BASE_URL = prevBase;
			if (prevKey === undefined) delete process.env.IGNORO_API_KEY; else process.env.IGNORO_API_KEY = prevKey;
			syncIgnoroProvider();
		}
	});
});
