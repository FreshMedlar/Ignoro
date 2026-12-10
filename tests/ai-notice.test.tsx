/**
 * The AI-generated-output notice sits under the chat composer, in both
 * languages. The billing dashboard carries the same statement; the app — where
 * answers actually appear — needs its own, localized per AGENTS.md → *Localization*.
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { parseHTML } from "linkedom";
import { ChatSessionComposer } from "../components/composer.tsx";
import { LocaleProvider } from "../components/i18n.tsx";
import { en as enCatalog, it as itCatalog } from "../src/core/i18n/index.ts";

const previous = (globalThis as { document?: unknown }).document;
(globalThis as { document?: unknown }).document = parseHTML("<html><body></body></html>").document;
after(() => {
	if (previous === undefined) delete (globalThis as { document?: unknown }).document;
	else (globalThis as { document?: unknown }).document = previous;
});

function composerMarkup(locale: "en" | "it"): Document {
	const html = renderToStaticMarkup(
		<LocaleProvider initialLocale={locale}>
			<ChatSessionComposer
				busy={false}
				value=""
				revision={0}
				onChange={() => {}}
				onSend={() => {}}
				onStop={() => {}}
				sendAllowed
				dictationActive={false}
			/>
		</LocaleProvider>,
	);
	return parseHTML(html).document;
}

describe("AI-generated-output notice", () => {
	it("renders the English notice directly under the message box", () => {
		const document = composerMarkup("en");
		const notice = document.querySelector("[data-testid=ai-output-notice]");
		assert.ok(notice, "the notice must render");
		assert.equal(notice.textContent, enCatalog["chat.aiNotice"]);
		// Directly under the composer: its previous sibling is the message box.
		const form = document.querySelector("[data-testid=composer]");
		assert.ok(form);
		assert.equal(form.nextElementSibling, notice);
	});

	it("renders the Italian notice in the Italian shell", () => {
		const document = composerMarkup("it");
		assert.equal(document.querySelector("[data-testid=ai-output-notice]")?.textContent, itCatalog["chat.aiNotice"]);
		assert.notEqual(itCatalog["chat.aiNotice"], enCatalog["chat.aiNotice"], "the notice is localized, not copied");
	});

	it("keeps the notice out of the send lane: it is text, not a control", () => {
		const document = composerMarkup("en");
		const notice = document.querySelector("[data-testid=ai-output-notice]")!;
		assert.equal(notice.querySelector("button, a, input"), null);
	});
});
