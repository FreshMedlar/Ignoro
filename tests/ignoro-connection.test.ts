import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, afterEach, describe, it } from "node:test";

const testData = fs.mkdtempSync(path.join(os.tmpdir(), "ignoro-connection-test-"));
process.env.LH_DATA_DIR = testData;
process.env.LH_AUTH_FILE = path.join(testData, "auth.json");
after(() => fs.rmSync(testData, { recursive: true, force: true }));

const { IGNORO_PROVIDER } = await import("../src/core/auth-keys.ts");
const { subscribe } = await import("../src/core/events.ts");
const { ignoroConnectionInvalidation, recoverFromInvalidIgnoroToken, refreshIgnoroConnection } = await import(
	"../src/server/ignoro-connection.ts"
);
const { deleteKey, providerKeyPresent, saveKey } = await import("../src/server/keys.ts");
const { piModels } = await import("../src/agent/models.ts");

const realFetch = globalThis.fetch;
const MARKER = path.join(testData, "ignoro-connection.json");

/** Answer every proxy fetch from one handler: a Response, or "throw". */
function stubProxy(answer: (url: string) => Response | "throw"): void {
	globalThis.fetch = (async (input: unknown) => {
		const url = String(input);
		const out = answer(url);
		if (out === "throw") throw new Error("network down");
		return out;
	}) as typeof fetch;
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
const CATALOG = { data: [{ id: "deepseek-flash" }, { id: "deepseek-v4-1-flash-1017" }] };
const POLICY = { version: 1, models: ["deepseek-flash"] };

/** A stored key plus a registered provider — the state of a connected app. */
function connected(): void {
	process.env.IGNORO_API_BASE_URL = "http://proxy.test/v1";
	process.env.LH_IGNORE_ENV_KEYS = "1"; // read the file only: no real-env precedence here
	assert.equal(saveKey(IGNORO_PROVIDER.envVar, "mgst_test_token_abcdefghijklmnop").ok, true);
	assert.equal(providerKeyPresent("ignoro"), true);
}

afterEach(() => {
	globalThis.fetch = realFetch;
	delete process.env.IGNORO_API_KEY;
	delete process.env.IGNORO_API_BASE_URL;
	delete process.env.LH_IGNORE_ENV_KEYS;
	fs.rmSync(MARKER, { force: true });
});

describe("Ignoro connection recovery", () => {
	it("clears a token the proxy refuses, and says so to the renderer", async () => {
		connected();
		const seen: { type: string; reason?: string; cleared?: boolean }[] = [];
		const off = subscribe((ev) => { if (ev.type === "ignoro-disconnected") seen.push(ev as never); });
		stubProxy(() => new Response(null, { status: 401 }));

		try {
			await refreshIgnoroConnection();
		} finally {
			off();
		}

		// The key is gone from the file, the provider left the catalog — that is
		// what returns the setup dialog to its sign-in stage.
		assert.equal(providerKeyPresent("ignoro"), false);
		assert.equal(piModels().getProvider(IGNORO_PROVIDER.id), undefined);
		assert.equal(seen.length, 1);
		assert.equal(seen[0]!.reason, "invalid_token");
		assert.equal(seen[0]!.cleared, true);
		const invalidation = ignoroConnectionInvalidation();
		assert.ok(invalidation);
		assert.equal(invalidation!.cleared, true);
		assert.ok(Date.parse(invalidation!.invalidatedAt) > 0);
	});

	it("keeps the token when the proxy answers 500, 429 or not at all", async () => {
		for (const answer of [() => new Response(null, { status: 500 }), () => new Response(null, { status: 429 }), () => "throw" as const]) {
			connected();
			fs.rmSync(MARKER, { force: true });
			const seen: string[] = [];
			const off = subscribe((ev) => { if (ev.type === "ignoro-disconnected") seen.push(ev.type); });
			stubProxy(answer);
			try {
				await refreshIgnoroConnection();
			} finally {
				off();
			}
			// A token may be perfectly good while the network is not: only a 401
			// is evidence of a dead key (owner, 2026-12-12).
			assert.equal(providerKeyPresent("ignoro"), true);
			assert.equal(seen.length, 0);
			deleteKey(IGNORO_PROVIDER.envVar);
		}
	});

	it("recovers when only the model-policy fetch is refused", async () => {
		connected();
		stubProxy((url) => (url.endsWith("/models") ? json(CATALOG) : new Response(null, { status: 401 })));

		await refreshIgnoroConnection();

		assert.equal(providerKeyPresent("ignoro"), false);
		assert.ok(ignoroConnectionInvalidation());
	});

	it("does not claim to have healed a token that a real env var owns", () => {
		process.env.IGNORO_API_BASE_URL = "http://proxy.test/v1";
		process.env.IGNORO_API_KEY = "mgst_env_owned_token"; // dev .env.local: env wins
		try {
			const invalidation = recoverFromInvalidIgnoroToken();
			// The file copy is gone, the live one is not — the app must say so
			// rather than pretend the sign-in screen will help.
			assert.equal(invalidation.cleared, false);
			assert.equal(providerKeyPresent("ignoro"), true);
			assert.equal(ignoroConnectionInvalidation()!.cleared, false);
		} finally {
			delete process.env.IGNORO_API_KEY;
		}
	});

	it("forgets the invalidation once a fetch succeeds", async () => {
		connected();
		stubProxy(() => new Response(null, { status: 401 }));
		await refreshIgnoroConnection();
		assert.ok(ignoroConnectionInvalidation());
		assert.equal(fs.existsSync(MARKER), true);

		// Reconnected: a token the proxy accepts is the only proof of a working
		// connection, so the expired lead must not outlive it.
		connected();
		stubProxy((url) => (url.endsWith("/models") ? json(CATALOG) : json(POLICY)));
		await refreshIgnoroConnection();

		assert.equal(ignoroConnectionInvalidation(), null);
		assert.equal(fs.existsSync(MARKER), false);
	});
});
