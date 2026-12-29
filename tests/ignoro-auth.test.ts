import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, afterEach, describe, it } from "node:test";

const testData = fs.mkdtempSync(path.join(os.tmpdir(), "ignoro-auth-test-"));
process.env.LH_DATA_DIR = testData;
process.env.LH_AUTH_FILE = path.join(testData, "auth.json");
after(() => fs.rmSync(testData, { recursive: true, force: true }));

const { IGNORO_PROVIDER, resolveIgnoroWebUrl } = await import("../src/core/auth-keys.ts");
const { authEnvRecord } = await import("../src/core/auth-env.ts");
const { subscribe } = await import("../src/core/events.ts");
const { STANDARD_IGNORO_SLOT_DEFAULTS } = await import("../src/core/settings.ts");
const { beginIgnoroConnect, completeIgnoroConnect, ensureStandardIgnoroModels } = await import("../src/server/ignoro-auth.ts");
const { deleteKey, providerKeyPresent } = await import("../src/server/keys.ts");
const { readSettings, writeSettings } = await import("../src/store/settings.ts");
const { syncIgnoroProvider } = await import("../src/server/ignoro-provider.ts");

const realFetch = globalThis.fetch;

/** Answer every proxy fetch from one handler: a Response, or "throw". */
function stubProxy(answer: (url: string) => Response | "throw", seen?: string[]): void {
	globalThis.fetch = (async (input: unknown) => {
		const url = String(input);
		seen?.push(url);
		const out = answer(url);
		if (out === "throw") throw new Error("network down");
		return out;
	}) as typeof fetch;
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const CATALOG = { data: [{ id: "deepseek-flash" }, { id: "deepseek-v4-1-flash-1017" }] };
const POLICY = { version: 1, models: ["deepseek-v4-1-flash-1017"] };

afterEach(() => {
	globalThis.fetch = realFetch;
});

/** The ambient shell may export IGNORO_API_KEY (snapshotted into realEnv at
 *  import); tests that connect must simulate "no env-owned key" deterministically. */
function withoutEnvOwnedKey(): () => void {
	const record = authEnvRecord();
	const had = record.realEnv.has(IGNORO_PROVIDER.envVar);
	record.realEnv.delete(IGNORO_PROVIDER.envVar);
	return () => {
		if (had) record.realEnv.add(IGNORO_PROVIDER.envVar);
	};
}

describe("Ignoro browser-redirect auth flow", () => {
	it("derives the billing web URL by stripping trailing /v1", () => {
		assert.equal(resolveIgnoroWebUrl(undefined), "https://api.magistro.education");
		assert.equal(resolveIgnoroWebUrl("http://127.0.0.1:8000/v1/"), "http://127.0.0.1:8000");
		assert.equal(resolveIgnoroWebUrl("https://api.ignoro.example/v1"), "https://api.ignoro.example");
	});

	it("issues a one-time state, rejects invalid/reused states, validates the token against the proxy, persists key, seeds defaults, and emits ignoro-connected", async () => {
		const restoreEnv = withoutEnvOwnedKey();
		const prevBase = process.env.IGNORO_API_BASE_URL;
		const prevKey = process.env.IGNORO_API_KEY;
		delete process.env.IGNORO_API_KEY;
		process.env.IGNORO_API_BASE_URL = "https://billing.ignoro.example/v1";
		syncIgnoroProvider();

		const events: string[] = [];
		const off = subscribe((ev) => {
			if (ev.type === "ignoro-connected") events.push(ev.type);
		});
		const seen: string[] = [];
		stubProxy((url) => (url.endsWith("/model-policy") ? json(POLICY) : json(CATALOG)), seen);

		try {
			const { state, authUrl } = beginIgnoroConnect("http://localhost:3000");
			const parsed = new URL(authUrl);
			assert.equal(parsed.origin, "https://billing.ignoro.example");
			assert.equal(parsed.pathname, "/app", "the connect flow lives on the dashboard page, not the landing page");
			assert.equal(parsed.searchParams.get("connect"), "1");
			assert.equal(parsed.searchParams.get("redirect_uri"), "http://localhost:3000/api/auth/ignoro/callback");
			assert.equal(parsed.searchParams.get("state"), state);

			assert.equal((await completeIgnoroConnect("wrong-state", "mgst_valid_token_123456")).ok, false);
			assert.equal(providerKeyPresent("ignoro"), false);

			const badToken = await completeIgnoroConnect(state, "short");
			assert.equal(badToken.ok, false);
			// State is consumed one-time so replays fail
			assert.equal((await completeIgnoroConnect(state, "mgst_valid_token_123456")).ok, false);

			const next = beginIgnoroConnect("http://127.0.0.1:4123");
			const ok = await completeIgnoroConnect(next.state, "mgst_valid_token_123456");
			assert.equal(ok.ok, true);
			assert.equal(providerKeyPresent("ignoro"), true);
			assert.deepEqual(events, ["ignoro-connected"]);
			// Audit A3: connect now validates — the proxy must have been asked.
			assert.ok(seen.some((url) => url.endsWith("/models")), "catalog fetched during connect");
			assert.ok(seen.some((url) => url.endsWith("/model-policy")), "policy fetched during connect");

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
			restoreEnv();
			if (prevBase === undefined) delete process.env.IGNORO_API_BASE_URL; else process.env.IGNORO_API_BASE_URL = prevBase;
			if (prevKey === undefined) delete process.env.IGNORO_API_KEY; else process.env.IGNORO_API_KEY = prevKey;
			syncIgnoroProvider();
		}
	});

	it("refuses a token the proxy answers 401 to: no success, key removed, disconnected emitted", async () => {
		const restoreEnv = withoutEnvOwnedKey();
		delete process.env.IGNORO_API_KEY;
		process.env.IGNORO_API_BASE_URL = "https://billing.ignoro.example/v1";
		syncIgnoroProvider();
		const events: string[] = [];
		const off = subscribe((ev) => {
			if (ev.type.startsWith("ignoro-")) events.push(ev.type);
		});
		stubProxy(() => new Response(null, { status: 401 }));

		try {
			const { state } = beginIgnoroConnect("http://localhost:3000");
			const result = await completeIgnoroConnect(state, "mgst_valid_token_123456");
			assert.equal(result.ok, false);
			if (!result.ok) assert.equal(result.status, 401);
			assert.equal(providerKeyPresent("ignoro"), false, "the refused token is deleted by the recovery");
			assert.deepEqual(events, ["ignoro-disconnected"]);
		} finally {
			off();
			restoreEnv();
			delete process.env.IGNORO_API_BASE_URL;
			delete process.env.IGNORO_API_KEY;
			syncIgnoroProvider();
		}
	});

	it("fails the connect when the proxy is unreachable, keeping the saved token for a retry", async () => {
		const restoreEnv = withoutEnvOwnedKey();
		delete process.env.IGNORO_API_KEY;
		process.env.IGNORO_API_BASE_URL = "https://billing.ignoro.example/v1";
		syncIgnoroProvider();
		const events: string[] = [];
		const off = subscribe((ev) => {
			if (ev.type === "ignoro-connected") events.push(ev.type);
		});
		stubProxy(() => "throw");

		try {
			const { state } = beginIgnoroConnect("http://localhost:3000");
			const result = await completeIgnoroConnect(state, "mgst_valid_token_123456");
			assert.equal(result.ok, false);
			if (!result.ok) assert.equal(result.status, 502);
			assert.equal(providerKeyPresent("ignoro"), true, "the token stays saved");
			assert.deepEqual(events, [], "no success is emitted");
		} finally {
			off();
			restoreEnv();
			deleteKey(IGNORO_PROVIDER.envVar);
			delete process.env.IGNORO_API_BASE_URL;
			delete process.env.IGNORO_API_KEY;
			syncIgnoroProvider();
		}
	});

	it("refuses to connect when the launch environment owns IGNORO_API_KEY", async () => {
		const record = authEnvRecord();
		record.realEnv.add(IGNORO_PROVIDER.envVar);
		process.env.IGNORO_API_KEY = "mgst_env_owned_token_123456";
		const events: string[] = [];
		const off = subscribe((ev) => {
			if (ev.type === "ignoro-connected") events.push(ev.type);
		});
		stubProxy(() => "throw"); // a regression must fail fast, never hit the network

		try {
			const { state } = beginIgnoroConnect("http://localhost:3000");
			const result = await completeIgnoroConnect(state, "mgst_valid_token_123456");
			assert.equal(result.ok, false);
			if (!result.ok) {
				assert.equal(result.status, 409);
				assert.match(result.error, /IGNORO_API_KEY/);
			}
			assert.deepEqual(events, []);
		} finally {
			off();
			record.realEnv.delete(IGNORO_PROVIDER.envVar);
			delete process.env.IGNORO_API_KEY;
			deleteKey(IGNORO_PROVIDER.envVar);
			syncIgnoroProvider();
		}
	});
});
