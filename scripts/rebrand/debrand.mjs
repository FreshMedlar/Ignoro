/** Re-apply the Ignoro naming after merging upstream commits.
 *
 * This fork is an independent, renamed clone: upstream text that arrives
 * through a merge says "LearnHarness" and must say "Ignoro" again. Run this
 * after every upstream merge (see AGENTS.md, "Upstream merges").
 *
 * Deliberate limits — these are identifiers, not copy, and the fork keeps them:
 *   - skills/learnharness-plugins/ and the shipped learnharness-plugins.zip
 *   - the portable SDK package name learnharness-plugin-api
 *   - internal headers x-learnharness-{desktop,subscriptions,claude-code}
 *   - the ChatGPT tool namespace "learnharness"
 * Licence attribution is never touched: LICENSE files, THIRD-PARTY.md and the
 * README's "Based on learnharness by amosblomqvist" line stand as written.
 *
 * Idempotent: a second run reports no changes.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/** Text files we rewrite. Anything else is binary payload and is skipped. */
const TEXT_EXTENSIONS = new Set([
	".md", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".yml", ".yaml",
	".css", ".html", ".txt", ".py", ".sh", ".toml", ".svg", ".example", ".gitignore",
]);

/** Never rewritten: attribution, generated trees, and historical records. */
const SKIP = [
	/(^|\/)LICENSE$/,
	/(^|\/)THIRD-PARTY\.md$/,
	// These explain the relationship and hold the rules themselves, so they
	// must be able to name upstream and spell out the identifier map. The
	// whole rebrand folder is skipped, scripts and README alike.
	/^AGENTS\.md$/,
	/^scripts\/rebrand\//,
	// The open-work list records what this fork did and why. Some of its
	// sentences name the ORIGINAL LearnHarness installation and the upstream
	// endpoints we removed; renaming those turns them into false statements
	// ("the original Ignoro app and its ~/.config/Ignoro", "Ignoro endpoints
	// are gone from shipped code"), so this file is written by hand.
	/^docs\/todo\.md$/,
	// These must keep the upstream product's spelling: they name the on-disk
	// profile directories of the original installation (audit A1 fix,
	// 2026-12-29). The CamelCase rule rewrites product names in paths, which
	// would silently retarget the agent's do-not-read denial at this app's own
	// profile instead of the previous product's.
	/^src\/agent\/tools\/legacy-profile\.ts$/,
	// Pins the legacy-profile spellings by literal array; skipping it keeps
	// the pin stable across debrand runs (a rewrite here would retarget the
	// pin consistently with the source and hide the breakage).
	/^tests\/source-access\.test\.ts$/,
	/^docs\/archive\//,
	/^\.next\//,
	/^node_modules\//,
	/^dist\//,
	/^core-plugins\//,
	/^public\/plugin-authoring\//,
	/^plugins\/[^/]+\/(dist|\.sdk)\//,
	/(^|\/)package-lock\.json$/,
];

/** Order matters: the path form first, so the capital rule cannot eat it. */
const REPLACEMENTS = [
	// The learning-data skill folder and its frontmatter name.
	[/skills\/learnharness(?![\w-])/g, "skills/ignoro"],
	[/^name: learnharness$/gm, "name: ignoro"],
	// Everything else that names the product in prose, copy, paths and URLs.
	// "X-LearnHarness-Desktop" is the title-cased form of the internal
	// x-learnharness-* header family, an identifier the fork keeps.
	[/(?<!X-)LearnHarness/g, "Ignoro"],
];

function trackedFiles() {
	const out = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
	return out.split("\0").filter(Boolean);
}

function rewrite(file) {
	const absolute = path.join(ROOT, file);
	const before = fs.readFileSync(absolute, "utf8");
	let after = before;
	for (const [pattern, replacement] of REPLACEMENTS) after = after.replace(pattern, replacement);
	if (after === before) return false;
	fs.writeFileSync(absolute, after);
	return true;
}

/** Upstream keeps its skill at skills/learnharness; the fork renames the folder. */
function renameSkillDirectory() {
	const from = path.join(ROOT, "skills", "learnharness");
	const to = path.join(ROOT, "skills", "ignoro");
	if (!fs.existsSync(from) || fs.existsSync(to)) return false;
	fs.renameSync(from, to);
	return true;
}

const renamedSkill = renameSkillDirectory();
const changed = [];
for (const file of trackedFiles()) {
	if (SKIP.some(pattern => pattern.test(file))) continue;
	if (!TEXT_EXTENSIONS.has(path.extname(file)) && !file.endsWith(".gitignore")) continue;
	const absolute = path.join(ROOT, file);
	if (!fs.existsSync(absolute)) continue;
	if (rewrite(file)) changed.push(file);
}

if (renamedSkill) console.log("[debrand] renamed skills/learnharness → skills/ignoro");
console.log(changed.length
	? `[debrand] rewrote ${changed.length} files:\n  ${changed.join("\n  ")}`
	: "[debrand] nothing to rewrite — already de-branded");
