/**
 * Server-steered models (owner 2026-12-09; per-tier/per-role targets and the
 * reasoning level, owner 2026-12-10): standard mode shows no model UI, so the
 * proxy decides the model AND the reasoning level for every tier and every
 * background role. These pin the pure half — the parsing that refuses
 * malformed bodies and drops only an unusable field, the chain order, the
 * first-servable pick, and the overlay that makes every surface agree.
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
	resolveEffectiveRoleSpec,
	resolveSettings,
	withPolicy,
	type ModelPolicy,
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

describe("parseModelPolicy — per-tier and per-role targets", () => {
	it("keeps the site's model and reasoning for a tier and a role", () => {
		const policy = parseModelPolicy({
			version: 1,
			models: ["subq-savant-1.4"],
			slots: { strong: { model: "subq-savant-1.4", reasoning: "high" } },
			roles: { researcher: { reasoning: "low" } },
		});
		assert.deepEqual(policy, {
			version: 1,
			models: ["subq-savant-1.4"],
			slots: { strong: { model: "subq-savant-1.4", reasoning: "high" } },
			roles: { researcher: { reasoning: "low" } },
		});
	});

	it("drops only the unusable field, never the whole policy", () => {
		const policy = parseModelPolicy({
			version: 1,
			models: ["a"],
			slots: { strong: { model: "../escape", reasoning: "turbo" }, cheap: { reasoning: "low" }, vision: "high" },
			roles: { deckBuilder: { model: "b" } },
		});
		assert.deepEqual(policy, { version: 1, models: ["a"], slots: { cheap: { reasoning: "low" } } });
	});

	it("a v1 body without targets parses to exactly the old policy", () => {
		assert.deepEqual(parseModelPolicy({ version: 1, models: ["a"] }), { version: 1, models: ["a"] });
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

describe("withPolicy", () => {
	const base = resolveSettings(null);
	const servable = (id: string) => id === "subq-savant-1.4" || id === "deepseek-flash";
	const pinned = (policy: ModelPolicy, base0 = base) => withPolicy(base0, policy, servable);

	it("pins every tier to the ordered list's first servable entry", () => {
		const out = pinned({ version: 1, models: ["subq-savant-1.4", "deepseek-flash"] });
		for (const slot of ["strong", "cheap", "vision"] as const) {
			assert.deepEqual(out.models[slot], { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" }, slot);
		}
		// Unnamed roles keep riding their slot, which is now the policy's model.
		for (const role of BACKGROUND_MODEL_ROLES) {
			assert.equal(out.agent.models[role], base.agent.models[role], role);
		}
	});

	it("applies the site's per-tier model and reasoning", () => {
		const out = pinned({
			version: 1,
			models: ["subq-savant-1.4"],
			slots: {
				strong: { model: "subq-savant-1.4", reasoning: "high" },
				cheap: { model: "deepseek-flash", reasoning: "off" },
			},
		});
		assert.deepEqual(out.models.strong, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4", thinkingLevel: "high" });
		assert.deepEqual(out.models.cheap, { provider: MODEL_POLICY_PROVIDER, id: "deepseek-flash", thinkingLevel: "off" });
		// An unnamed tier still gets the policy's model, and no invented level.
		assert.deepEqual(out.models.vision, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" });
	});

	it("keeps the record's reasoning level when the site names none — never medium by accident", () => {
		const stored = resolveSettings({
			version: 1,
			models: { strong: { model: { provider: "ignoro", id: "deepseek-flash" }, thinkingLevel: "low" } },
		});
		const out = pinned({ version: 1, models: ["subq-savant-1.4"] }, stored);
		assert.equal(out.models.strong?.id, "subq-savant-1.4");
		assert.equal(out.models.strong?.thinkingLevel, "low");
	});

	it("lets the site's reasoning override the record's", () => {
		const stored = resolveSettings({
			version: 1,
			models: { strong: { model: { provider: "ignoro", id: "deepseek-flash" }, thinkingLevel: "low" } },
		});
		const out = pinned({ version: 1, models: ["subq-savant-1.4"], slots: { strong: { reasoning: "max" } } }, stored);
		assert.equal(out.models.strong?.thinkingLevel, "max");
	});

	it("keeps a tier's cache retention", () => {
		const stored = resolveSettings({
			version: 1,
			models: { cheap: { model: { provider: "ignoro", id: "deepseek-flash" }, cacheRetention: "long" } },
		});
		const out = pinned({ version: 1, models: ["subq-savant-1.4"] }, stored);
		assert.equal(out.models.cheap?.cacheRetention, "long");
	});

	it("applies a background role's own target, level included", () => {
		const out = pinned({ version: 1, models: ["subq-savant-1.4"], roles: { researcher: { model: "deepseek-flash", reasoning: "low" } } });
		assert.deepEqual(out.agent.models.researcher, { provider: MODEL_POLICY_PROVIDER, id: "deepseek-flash", thinkingLevel: "low" });
	});

	it("falls back to the chain when a target names a model the proxy cannot serve", () => {
		const out = pinned({ version: 1, models: ["subq-savant-1.4"], slots: { strong: { model: "not-served", reasoning: "high" } } });
		assert.equal(out.models.strong?.id, "subq-savant-1.4");
		assert.equal(out.models.strong?.thinkingLevel, "high");
	});

	it("leaves the record untouched when nothing is servable — the honest 503 path", () => {
		assert.deepEqual(withPolicy(base, { version: 1, models: ["x"] }, () => false), base);
		assert.deepEqual(withPolicy(base, null, () => false), base);
	});

	it("overrides a stored slot the user never sees in standard mode", () => {
		const stored = resolveSettings({
			version: 1,
			models: { strong: { model: { provider: "openai", id: "gpt-5" } }, cheap: { model: { provider: "openai", id: "gpt-5-mini" } } },
			agent: { models: { researcher: { model: { provider: "anthropic", id: "claude" } } } },
		});
		const out = pinned({ version: 1, models: ["subq-savant-1.4"] }, stored);
		assert.deepEqual(out.models.strong, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" });
		assert.deepEqual(out.models.cheap, { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" });
		// Unnamed role: its own stored override survives, riding the pinned tier.
		assert.equal(out.agent.models.researcher?.id, "claude");
		assert.equal(out.agent.models.researcher?.provider, "anthropic");
	});

	// The engine seam (owner, 2026-12-21): jobs and pipeline stages read the
	// OVERLAID view, so a stored slot the policy already replaced cannot make
	// them run a model — or demand a key — the site never chose.
	it("resolves a slot-riding role (pdfReader) from the policy's tier, not the record's stale slot", () => {
		const stored = resolveSettings({
			version: 1,
			models: {
				strong: { model: { provider: "deepseek", id: "deepseek-flash" } },
				cheap: { model: { provider: "deepseek", id: "deepseek-flash" } },
				vision: { model: { provider: "deepseek", id: "deepseek-flash" } },
			},
		});
		const out = pinned({ version: 1, models: ["subq-savant-1.4"] }, stored);
		for (const role of ["pdfReader", "prober", "teacher"] as const) {
			assert.deepEqual(resolveEffectiveRoleSpec(role, out), { provider: MODEL_POLICY_PROVIDER, id: "subq-savant-1.4" }, role);
		}
	});

	it("resolves a background role from its own resolved entry, and nothing when the chain is empty", () => {
		const out = pinned({ version: 1, models: ["subq-savant-1.4"], roles: { researcher: { model: "deepseek-flash" } } });
		assert.deepEqual(resolveEffectiveRoleSpec("researcher", out), { provider: MODEL_POLICY_PROVIDER, id: "deepseek-flash" });
		assert.equal(resolveEffectiveRoleSpec("pdfReader", resolveSettings(null)), undefined, "no model anywhere refuses honestly");
	});

	it("leaves everything else in the record alone", () => {
		const stored = resolveSettings({ version: 1, compaction: { thresholdTokens: 77_000 }, graph: { enabled: false } });
		const out = pinned({ version: 1, models: ["deepseek-flash"] }, stored);
		assert.equal(out.compaction.thresholdTokens, 77_000);
		assert.equal(out.graph.enabled, false);
		assert.equal(out.general.language, stored.general.language);
	});
});
