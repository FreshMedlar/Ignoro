/** Fork releases carry an -ignoro.N suffix (0.8.0-ignoro.1). Compatibility
 *  reads the numeric triple for the APP version, while manifest authors keep
 *  writing strict x.y.z — otherwise every plugin would refuse the build. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { compareCommunityVersions } from "../src/core/community-catalog.ts";
import { parsePluginManifest } from "../src/core/plugins.ts";

const manifest = (extra: Record<string, unknown> = {}) => ({
	apiVersion: 1, id: "example", name: "Example", version: "1.0.0", minAppVersion: "0.4.1", backend: "backend.cjs", ...extra,
});

test("a suffixed app version satisfies the version it is built from", () => {
	const parsed = parsePluginManifest(manifest(), "example", "0.8.0-ignoro.1");
	assert.equal(parsed.minAppVersion, "0.4.1");
	assert.doesNotThrow(() => parsePluginManifest(manifest({ minAppVersion: "0.8.0" }), "example", "0.8.0-ignoro.1"));
	assert.doesNotThrow(() => parsePluginManifest(manifest(), "example", "0.8.0"));
});

test("a newer minAppVersion still refuses the build", () => {
	assert.throws(
		() => parsePluginManifest(manifest({ minAppVersion: "1.0.0" }), "example", "0.8.0-ignoro.1"),
		/Requires Ignoro 1\.0\.0 or newer/,
	);
});

test("manifest versions stay strictly x.y.z — authors do not get the suffix", () => {
	assert.throws(
		() => parsePluginManifest(manifest({ version: "0.8.0-ignoro.1" }), "example", "0.8.0-ignoro.1"),
		/three numeric components/,
	);
	assert.throws(
		() => parsePluginManifest(manifest({ minAppVersion: "0.8.0-ignoro.1" }), "example", "0.8.0-ignoro.1"),
		/three numeric components/,
	);
});

test("an unreadable app version fails closed", () => {
	assert.throws(() => parsePluginManifest(manifest(), "example", "eight"), /App version must be/);
	assert.throws(() => parsePluginManifest(manifest(), "example", ""), /App version must be/);
});

test("community comparison reads the triple on both sides", () => {
	assert.equal(compareCommunityVersions("0.8.0-ignoro.1", "0.8.0"), 0);
	assert.ok(compareCommunityVersions("0.8.0-ignoro.2", "0.7.9") > 0);
	assert.ok(compareCommunityVersions("0.8.0-ignoro.1", "0.8.1") < 0);
	assert.ok(compareCommunityVersions("0.9.0-ignoro.1", "0.8.0-ignoro.9") > 0);
});
