/**
 * WHAT HAPPENS WHEN THE STORED TOKEN IS NO LONGER THE SITE'S (owner, 2026-12-12).
 *
 * A connect rotates only the profile's token, so any earlier device holding the
 * previous one is orphaned: every request then answers 401 `invalid_token`. The
 * user's only clue was the proxy's own JSON in the chat error, because
 * `setupStage` reports "pickers" whenever a provider key EXISTS — a dead key
 * still exists, so the sign-in screen never came back (found on the owner's
 * installed build, 0.8.0-ignoro.3).
 *
 * This module closes that: the two read-only proxy fetches distinguish a 401
 * from every other failure (`IgnoroFetchOutcome`), and a 401 clears the stored
 * key so the catalog loses the provider, the setup stage returns to "keys", and
 * the connect screen is reachable again. Nothing else may clear a key — a 5xx,
 * a timeout or a truncated body means the token is fine and the network is not.
 *
 * The invalidation is also written to `data/ignoro-connection.json` so the
 * sign-in screen can say the connection expired instead of showing the generic
 * lead after a reload. A successful fetch clears it again: a token that works is
 * the only proof of a working connection.
 *
 * Kept out of `keys.ts` and `ignoro-provider.ts` on purpose: both of them are
 * imported at module init (keys.ts reflects the file into the env and syncs the
 * provider), and a recovery that imports them back would make an init cycle.
 */

import fs from "node:fs";
import path from "node:path";
import { PATHS } from "../../config.ts";
import { IGNORO_PROVIDER } from "../core/auth-keys.ts";
import { emit } from "../core/events.ts";
import { writeFileAtomicSync } from "../store/atomic-write.ts";
import { deleteKey } from "./keys.ts";
import { readIgnoroApiKey, refreshIgnoroModels } from "./ignoro-provider.ts";
import { refreshModelPolicy } from "./model-policy.ts";

const MARKER_FILE = path.join(/* turbopackIgnore: true */ PATHS.data, "ignoro-connection.json");

export interface IgnoroConnectionInvalidation {
	invalidatedAt: string;
	/** False when the token came from a REAL env var (dev `.env.local`): the file
	 *  copy is gone but the live one survives, so the app cannot heal itself and
	 *  the honest thing is to say so rather than pretend it is fixed. */
	cleared: boolean;
}

function parseMarker(value: unknown): IgnoroConnectionInvalidation | null {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
	const record = value as Record<string, unknown>;
	if (typeof record.invalidatedAt !== "string" || !record.invalidatedAt) return null;
	return { invalidatedAt: record.invalidatedAt, cleared: record.cleared === true };
}

/** The recorded invalidation, or null. Never throws, never fetches.
 *  Read from disk every time: it is one small file behind an admin-less GET, and
 *  a cached copy would need invalidating from three call sites. */
export function ignoroConnectionInvalidation(): IgnoroConnectionInvalidation | null {
	try {
		return parseMarker(JSON.parse(fs.readFileSync(MARKER_FILE, "utf8")));
	} catch {
		return null; // absent or unreadable marker: an ordinary sign-in lead.
	}
}

function writeMarker(invalidation: IgnoroConnectionInvalidation): void {
	try {
		fs.mkdirSync(path.dirname(/* turbopackIgnore: true */ MARKER_FILE), { recursive: true });
		writeFileAtomicSync(MARKER_FILE, JSON.stringify({ version: 1, ...invalidation }));
	} catch { /* a marker that cannot be written must not break recovery. */ }
}

function clearMarker(): void {
	try { fs.rmSync(MARKER_FILE, { force: true }); } catch { /* best effort */ }
}

/**
 * The token the proxy just refused is dead: drop it so the app can offer the
 * connect screen again, remember why, and tell the renderer.
 *
 * `deleteKey` removes the file copy always and the env copy only when it was
 * ours — a real env var (dev `.env.local`) survives, which is why the marker
 * records whether the app is actually healed.
 */
export function recoverFromInvalidIgnoroToken(): IgnoroConnectionInvalidation {
	deleteKey(IGNORO_PROVIDER.envVar);
	// A token that still reads back came from a real env var: this app may not
	// clear it, and deleteKey has already re-synced the provider to keep it.
	const cleared = readIgnoroApiKey() === undefined;
	const invalidation: IgnoroConnectionInvalidation = { invalidatedAt: new Date().toISOString(), cleared };
	writeMarker(invalidation);
	// deleteKey re-synced the provider; the event is what makes an open window
	// re-read the key status and show the sign-in screen.
	emit("ignoro-disconnected", { reason: "invalid_token", cleared });
	return invalidation;
}

/** Outcome of a refresh for callers that must know whether the proxy answered.
 *  "ok" — the catalog fetch got a usable answer (the token works); "unauthorized" —
 *  a 401 ran the recovery above; "failed" — the proxy did not answer usably
 *  (network error, timeout, 5xx). Existing callers ignore the return value. */
export type IgnoroRefreshResult = "ok" | "unauthorized" | "failed";

/**
 * Refresh the catalog and the policy, and recover once if either says the token
 * is dead. Callers are the boot path and the models route; both used to ignore
 * the outcome, which is how the 401 stayed invisible.
 */
export async function refreshIgnoroConnection(): Promise<IgnoroRefreshResult> {
	const models = await refreshIgnoroModels();
	const policy = models === "unauthorized" ? models : await refreshModelPolicy();
	if (models === "unauthorized" || policy === "unauthorized") {
		recoverFromInvalidIgnoroToken();
		return "unauthorized";
	}
	// The catalog fetch is the token check: a body the proxy answered means the
	// token works, whatever the policy fetch did.
	if (models === "updated" || models === "unchanged") clearMarker();
	return models === "failed" ? "failed" : "ok";
}
