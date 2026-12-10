/**
 * Server-steered models (owner 2026-12-09): standard mode shows no model UI,
 * so the proxy's ordered preference list decides what every slot and every
 * background role runs. These pin the pure half — the parsing that refuses
 * malformed bodies, the chain order, the first-servable pick, and the overlay
 * that makes ALL FOUR surfaces agree on one model.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	BACKGROUND_MODEL_ROLES,
	MODEL_POLICY_FALLBACK_ID,
	MODEL_POLICY_PROVIDER,
	firstServableId,
	parseModelPolicy,
	policyChain,
	resolveSettings,
	withPolicyModel,
} from "../src/core/index.ts";

describe("parseModelPolicy", () => {
	it("accepts the contract and keeps the order", () => {
		const policy = parseModelPolicy({ version: 1, models: ["subq-savant-1.4", "deepseek-flash"] });
		assert.deepEqual(policy, { version: 1, models: ["subq-savant-1.4", "deepseek-flash"] });
	});

	it("collapses duplicates without reordering", () => {
		const policy = parseModelPolicy({ version: 1, models: ["a", "b", "a"] });
		assert.deepEqual(policy?.models, ["a", "b"]);
	});

	it("drops unusable ids and keeps the rest", () => {
		const policy = parseModelPolicy({
			version: 1,
			models: ["subq-savant-1.4", "", 42, null, "../escape", ".", "a//b"],
		});
		assert.deepEqual(policy?.models, ["subq-savant-1.4"]);
	});

	it("refuses a malformed body rather than emptying the policy", () => {
		for (const raw of [null, undefined, "models", [], {}, { version: 2, models: ["a"] }, { version: 1 }, { version: 1, models: [] }, { version: 1, models: ["../x"] }]) {
			assert.equal(parseModelPolicy(raw), null, `refused: ${JSON.stringify(raw)}`);
		}
	});
});

describe("policyChain", () => {
	it("appends the compiled fallback after the server's order", () => {
		assert.deepEqual(policyChain({ version: 1, models: ["subq-savant-1.4"] }), ["subq-savant-1.4", MODEL_POLICY_FALLBACK_ID]);
	});

	it("does not duplicate a fallback the server already named", () => {
		assert.deepEqual(policyChain({ version: 1, models: [MODEL_POLICY_FALLBACK_ID, "x"] }), [MODEL_POLICY_FALLBACK_ID, "x"]);
	});

	it("a missing policy still offers the fallback", () => {
		assert.deepEqual(policyChain(null), [MODEL_POLICY_FALLBACK_ID]);
	});
});

describe("firstServableId", () => {
	const policy = { version: 1 as const, models: ["subq-savant-1.4", "deepseek-chat"] };

	it("takes the first entry the proxy actually carries", () => {
		assert.equal(firstServableId(policy, (id) => id === "deepseek-chat"), "deepseek-chat");
	});

	it("prefers the server's order over any other candidate", () => {
		assert.equal(firstServableId(policy, () => true), "subq-savant-1.4");
	});

	it("falls back only when nothing earlier resolves", () => {
		assert.equal(firstServableId(policy, (id) => id === MODEL_POLICY_FALLBACK_ID), MODEL_POLICY_FALLBACK_ID);
	});

	it("resolves nothing when the proxy carries none of them — the honest 503", () => {
		assert.equal(firstServableId(policy, () => false), undefined);
	});
});

describe("withPolicyModel", () => {
	const base = resolveSettings(null);

	it("pins every slot AND every background role to the one model", () => {
		const pinned = withPolicyModel(base, "subq-savant-1.4");
		for (const slot of ["strong", "cheap", "vision"] as const) {
			assert.deepEqual(pinned.models[slot], { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" }, slot);
		}
		for (const role of BACKGROUND_MODEL_ROLES) {
			assert.deepEqual(pinned.agent.models[role], { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" }, role);
		}
	});

	it("overrides a stored slot the user never sees in standard mode", () => {
		const stored = resolveSettings({
			version: 1,
			models: { strong: { model: { provider: "openai", id: "gpt-5" }, thinkingLevel: "high" }, cheap: { model: { provider: "openai", id: "gpt-5-mini" } } },
			agent: { models: { researcher: { model: { provider: "anthropic", id: "claude" } } } },
		});
		const pinned = withPolicyModel(stored, "subq-savant-1.4");
		assert.deepEqual(pinned.models.strong, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" });
		assert.deepEqual(pinned.models.cheap, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" });
		assert.deepEqual(pinned.agent.models.researcher, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" });
	});

	it("leaves everything else in the record alone", () => {
		const stored = resolveSettings({ version: 1, compaction: { thresholdTokens: 77_000 }, graph: { enabled: false } });
		const pinned = withPolicyModel(stored, "deepseek-flash");
		assert.equal(pinned.compaction.thresholdTokens, 77_000);
		assert.equal(pinned.graph.enabled, false);
		assert.equal(pinned.general.language, stored.general.language);
	});
});
