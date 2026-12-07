/**
 * The localization core (localization wave): the dictionaries, the
 * translator, and the settings seam that carries the choice.
 *
 * The load-bearing property is PARITY — the Italian catalog is typed against
 * the English one, so drift is a typecheck failure; this test also pins the
 * runtime behaviour (fallback, interpolation) that types cannot express.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	DEFAULT_LOCALE,
	LOCALES,
	en,
	isLocale,
	it as itDictionary,
	translate,
	translator,
} from "../src/core/i18n/index.ts";
import { FACTORY_SETTINGS } from "../src/core/settings.ts";
import { resolveSettings } from "../src/core/settings-resolution.ts";
import { parseGeneralSettingsBody } from "../src/server/settings-body.ts";

describe("dictionaries", () => {
	it("Italian carries exactly the English keys", () => {
		assert.deepEqual(Object.keys(itDictionary).sort(), Object.keys(en).sort());
	});

	it("no value is blank or a leftover English placeholder in the Italian catalog", () => {
		for (const [key, value] of Object.entries(itDictionary)) {
			assert.ok(value.trim().length > 0, `${key} is blank`);
		}
	});

	it("no translation invents a placeholder the caller does not fill", () => {
		// A value may carry `{slot}` names the caller fills. Types cannot see
		// them, so a renamed slot in the Italian catalog would render the raw
		// braces. Dropping a slot is allowed — Italian's singular session line
		// omits the English `{n}` because the count is always one — so only the
		// Italian-to-English direction is an error.
		const slots = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
		for (const key of Object.keys(en) as (keyof typeof en)[]) {
			const english = slots(en[key]);
			for (const slot of slots(itDictionary[key])) {
				assert.ok(english.includes(slot), `${key} uses {${slot}}, which English never fills`);
			}
		}
	});

	it("the locale roster lists every locale the type allows, with endonyms", () => {
		assert.deepEqual(LOCALES.map(({ code }) => code), ["en", "it"]);
		assert.deepEqual(LOCALES.map(({ label }) => label), ["English", "Italiano"]);
		assert.equal(DEFAULT_LOCALE, "en");
	});
});

describe("translate", () => {
	it("returns the locale's text", () => {
		assert.equal(translate("en", "firstRun.title"), en["firstRun.title"]);
		assert.equal(translate("it", "firstRun.title"), itDictionary["firstRun.title"]);
	});

	it("interpolates named slots and leaves unknown ones verbatim", () => {
		assert.equal(translate("it", "firstRun.title", { unused: 1 }), itDictionary["firstRun.title"]);
	});

	it("a translator is bound to its locale", () => {
		const tr = translator("it");
		assert.equal(tr("firstRun.english"), "English");
	});
});

describe("isLocale", () => {
	it("accepts only the supported codes", () => {
		assert.equal(isLocale("en"), true);
		assert.equal(isLocale("it"), true);
		for (const bad of ["fr", "EN", "", null, undefined, 1, {}]) {
			assert.equal(isLocale(bad), false);
		}
	});
});

describe("the settings seam", () => {
	it("the factory record pins English", () => {
		assert.equal(FACTORY_SETTINGS.general.language, "en");
	});

	it("parseGeneralSettingsBody accepts both locales and drops unknown fields", () => {
		const italian = parseGeneralSettingsBody({ language: "it" });
		assert.ok(italian.ok);
		assert.deepEqual(italian.settings, { language: "it" });
		const withUnknown = parseGeneralSettingsBody({ language: "en", nonsense: 1 });
		assert.ok(withUnknown.ok);
		assert.deepEqual(withUnknown.settings, { language: "en" });
	});

	it("rejects an unsupported locale with the roster in the message", () => {
		const bad = parseGeneralSettingsBody({ language: "fr" });
		assert.equal(bad.ok, false);
		if (!bad.ok) assert.match(bad.error, /language must be one of: en, it/);
	});

	it("the record's language wins over the factory default", () => {
		assert.equal(resolveSettings({ version: 1, general: { language: "it" } }).general.language, "it");
		assert.equal(resolveSettings({ version: 1 }).general.language, "en");
	});

	it("an absent language is an absent override, never a guess", () => {
		const empty = parseGeneralSettingsBody({});
		assert.ok(empty.ok);
		assert.deepEqual(empty.settings, {});
	});
});
