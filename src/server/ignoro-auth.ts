/**
 * Browser-redirect authentication flow for the hosted Ignoro billing/token
 * service. Generates one-time CSRF state tokens, receives the loopback callback,
 * persists `IGNORO_API_KEY`, validates it against the service before reporting
 * success (audit A3, owner decision 2026-12-29), seeds standard-user default
 * model slots, and broadcasts `"ignoro-connected"` over the SSE bus.
 */

import { randomBytes } from "node:crypto";
import { emit } from "../core/events.ts";
import { IGNORO_PROVIDER, resolveIgnoroWebUrl } from "../core/auth-keys.ts";
import { authEnvRecord } from "../core/auth-env.ts";
import {
	CURRENT_SETTINGS_VERSION,
	MODEL_SLOTS,
	STANDARD_IGNORO_SLOT_DEFAULTS,
	STANDARD_USER_SETTINGS,
	type ModelsSettings,
} from "../core/settings.ts";
import { readSettings, writeSettings } from "../store/settings.ts";
import { saveKey } from "./keys.ts";
import { refreshIgnoroConnection } from "./ignoro-connection.ts";

const CONNECT_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 50;
const KEY = Symbol.for("lh.ignoroAuthStates");

interface PendingState {
	expiresAt: number;
}

function pendingStates(): Map<string, PendingState> {
	const g = globalThis as typeof globalThis & { [KEY]?: Map<string, PendingState> };
	return (g[KEY] ??= new Map());
}

function pruneExpired(now = Date.now()): void {
	const map = pendingStates();
	for (const [k, v] of map) {
		if (v.expiresAt <= now) map.delete(k);
	}
	while (map.size > MAX_PENDING_STATES) {
		const oldest = map.keys().next().value;
		if (!oldest) break;
		map.delete(oldest);
	}
}

export function ignoroWebUrl(): string {
	return resolveIgnoroWebUrl(process.env[IGNORO_PROVIDER.baseUrlEnvVar]);
}

/** Populate any unset strong/cheap/vision slots with `deepseek-flash` (low)
 *  when standard-user mode is active so users can start chatting immediately. */
export function ensureStandardIgnoroModels(): void {
	const existing = readSettings() ?? { version: CURRENT_SETTINGS_VERSION };
	const models: ModelsSettings = { ...existing.models };
	let changed = false;
	for (const slot of MODEL_SLOTS) {
		if (!models[slot]?.model) {
			models[slot] = { ...STANDARD_IGNORO_SLOT_DEFAULTS[slot] };
			changed = true;
		}
	}
	if (changed) {
		writeSettings({ ...existing, version: CURRENT_SETTINGS_VERSION, models });
	}
}

export function beginIgnoroConnect(appOrigin: string): { state: string; authUrl: string } {
	let parsed: URL;
	try {
		parsed = new URL(appOrigin);
	} catch {
		throw new Error("Invalid app origin");
	}
	if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || parsed.username || parsed.password || parsed.search || parsed.hash) {
		throw new Error("Invalid app origin");
	}
	const origin = parsed.origin;
	const state = randomBytes(24).toString("hex");
	pruneExpired();
	pendingStates().set(state, { expiresAt: Date.now() + CONNECT_TTL_MS });

	const redirectUri = `${origin}/api/auth/ignoro/callback`;
	// The connect flow lives on the account dashboard page (`/app` — it reads
	// ?connect=1 and calls /auth/connect-token), NOT on the landing page.
	const authUrl = `${ignoroWebUrl()}/app?connect=1&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`;
	return { state, authUrl };
}

export async function completeIgnoroConnect(
	state: string,
	token: string,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
	const trimmedState = state.trim();
	const pending = trimmedState ? pendingStates().get(trimmedState) : undefined;
	if (!pending || pending.expiresAt <= Date.now()) {
		if (trimmedState) pendingStates().delete(trimmedState);
		return { ok: false, status: 400, error: "Sign-in request expired or invalid. Start again from Ignoro." };
	}
	pendingStates().delete(trimmedState);

	// A key the launch environment owns can never be replaced from the browser
	// (env wins at request time), so refusing honestly beats a false success
	// (owner decision 2026-12-29, audit A3). Packaged apps never set the var.
	if (authEnvRecord().realEnv.has(IGNORO_PROVIDER.envVar)) {
		return {
			ok: false,
			status: 409,
			error: `This launch environment owns ${IGNORO_PROVIDER.envVar}. Restart Ignoro without that variable set to sign in with a different account.`,
		};
	}

	const saved = saveKey(IGNORO_PROVIDER.envVar, token);
	if (!saved.ok) {
		return { ok: false, status: 400, error: saved.error };
	}

	// Validate before reporting success (owner decision 2026-12-29, audit A3):
	// the proxy must answer, so "connected" never means "unvalidated".
	const refreshed = await refreshIgnoroConnection();
	if (refreshed === "unauthorized") {
		// The recovery already deleted the key and emitted ignoro-disconnected.
		return { ok: false, status: 401, error: "The Ignoro service refused this token. Start sign-in again to receive a new one." };
	}
	if (refreshed === "failed") {
		// The token stays saved (owner decision 2026-12-29): the boot-path refresh
		// validates it on the next launch, and sign-in can be retried now.
		return { ok: false, status: 502, error: "Could not reach the Ignoro service to validate the token. It has been saved — check your connection and sign in again." };
	}
	if (STANDARD_USER_SETTINGS) {
		ensureStandardIgnoroModels();
	}
	emit("ignoro-connected", {});
	return { ok: true };
}
