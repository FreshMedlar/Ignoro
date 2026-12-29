import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, afterEach, it } from "node:test";

const testData = fs.mkdtempSync(path.join(os.tmpdir(), "ignoro-connect-access-"));
process.env.LH_DATA_DIR = testData;
process.env.LH_AUTH_FILE = path.join(testData, "auth.json");
after(() => fs.rmSync(testData, { recursive: true, force: true }));

const { GET } = await import("../app/api/auth/ignoro/callback/route.ts");
const { IGNORO_PROVIDER } = await import("../src/core/auth-keys.ts");
const { authEnvRecord } = await import("../src/core/auth-env.ts");
const { beginIgnoroConnect } = await import("../src/server/ignoro-auth.ts");
const { deleteKey, providerKeyPresent } = await import("../src/server/keys.ts");

const realFetch = globalThis.fetch;

/** Answer every proxy fetch from one handler: a Response, or "throw". Tests must
 *  never reach the real hosted service (audit A3 made connect validate). */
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
 *  import); connect tests must simulate "no env-owned key" deterministically. */
function withoutEnvOwnedKey(): () => void {
	const record = authEnvRecord();
	const had = record.realEnv.has(IGNORO_PROVIDER.envVar);
	record.realEnv.delete(IGNORO_PROVIDER.envVar);
	return () => {
		if (had) record.realEnv.add(IGNORO_PROVIDER.envVar);
	};
}

const ENV_KEYS = ["LH_DESKTOP_SERVER", "LH_DESKTOP_API_SECRET", "LH_ALLOWED_HOSTS", "IGNORO_API_KEY"] as const;

function withMode(mode: "packaged" | "browser-only", run: () => Promise<void> | void): Promise<void> | void {
	const saved = ENV_KEYS.map((key) => process.env[key]);
	delete process.env.IGNORO_API_KEY;
	delete process.env.LH_ALLOWED_HOSTS;
	if (mode === "packaged") {
		process.env.LH_DESKTOP_SERVER = "1";
		process.env.LH_DESKTOP_API_SECRET = "a".repeat(64);
	} else {
		delete process.env.LH_DESKTOP_SERVER;
		delete process.env.LH_DESKTOP_API_SECRET;
	}
	try {
		return run();
	} finally {
		ENV_KEYS.forEach((key, index) => {
			if (saved[index] === undefined) delete process.env[key];
			else process.env[key] = saved[index];
		});
	}
}

it("the external browser's loopback callback completes the connect in browser-only AND packaged mode", async () => {
	for (const mode of ["browser-only", "packaged"] as const) {
		await withMode(mode, async () => {
			const restoreEnv = withoutEnvOwnedKey();
			const seen: string[] = [];
			stubProxy((url) => (url.endsWith("/model-policy") ? json(POLICY) : json(CATALOG)), seen);
			try {
				const { state } = beginIgnoroConnect("http://127.0.0.1:44457");
				// No x-learnharness-desktop header: this is the user's real browser,
				// which cannot hold the per-launch secret. The callback route is the
				// one API route exempted from that gate (proxy.ts matcher).
				const request = new Request(
					`http://127.0.0.1:44457/api/auth/ignoro/callback?state=${state}&token=mgst_valid_token_123456`,
					{ method: "GET", headers: { "user-agent": "Mozilla/5.0" } },
				);
				const response = await GET(request);
				assert.equal(response.status, 200, mode);
				assert.match(await response.text(), /Ignoro is connected/, mode);
				assert.equal(providerKeyPresent("ignoro"), true, mode);
				// Audit A3: the route-level connect validates against the proxy too.
				assert.ok(seen.some((url) => url.endsWith("/models")), mode);
				deleteKey(IGNORO_PROVIDER.envVar);
			} finally {
				restoreEnv();
			}
		});
	}
});

it("the callback still enforces the browser host gate (DNS rebinding) in both modes", async () => {
	for (const mode of ["browser-only", "packaged"] as const) {
		await withMode(mode, async () => {
			const request = new Request(
				"http://rebind.invalid/api/auth/ignoro/callback?state=abc&token=mgst_valid_token_123456",
				{ method: "GET", headers: { host: "rebind.invalid" } },
			);
			const response = await GET(request);
			assert.equal(response.status, 403, mode);
			assert.equal(response.headers.get("cache-control"), "no-store", mode);
			assert.deepEqual(
				await response.json(),
				{ error: "This host name is not allowed. Use localhost or an IP address, or add the name to LH_ALLOWED_HOSTS." },
				mode,
			);
			assert.equal(providerKeyPresent("ignoro"), false, mode);
		});
	}
});
