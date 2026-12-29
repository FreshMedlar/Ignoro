/**
 * The previous product's profile directories, one per platform (audit A1,
 * owner decision 2026-12-29). These strings must keep the upstream product's
 * spelling: they name the on-disk directory of the original installation
 * (`~/.config/LearnHarness` and its macOS/Windows equivalents), and the
 * debrand pass rewrites the CamelCase product name in paths — so this file is
 * on that pass's SKIP list (scripts/rebrand/debrand.mjs) with this reason,
 * and tests/source-access.test.ts pins these spellings the same way.
 *
 * The agent never reads or walks into these trees: they hold the old app's
 * auth.json, its subscription credential files and its browser profile
 * (session cookies) — as private as this app's own credential stores.
 */
export const LEGACY_PROFILE_PATHS = [
	".config/LearnHarness",
	"Library/Application Support/LearnHarness",
	"AppData/Roaming/LearnHarness",
] as const;
