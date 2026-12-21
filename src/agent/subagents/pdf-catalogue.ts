/**
 * THE PDF CATALOGUE (large-PDF wave, owner decision 2026-12-21).
 *
 * A big document is indexed, not triaged: a TEXT-ONLY pass over every page
 * (no operator lists, so no page image is ever decoded) plus the document's own
 * outline, cached on disk so the whole thing happens once per file and never
 * again. Measured on the 103 MiB / 496-page scan that killed the server: the
 * full text pass takes 1.7 s and does not grow RSS, while the shipped triage
 * (text + operator list per page, image decoders on) passed 4.4 GB and never
 * finished a page walk.
 *
 * The catalogue is the LLM-free tier: page count, per-page text, per-page
 * length and the outline. The agent reads that index and asks for the slices it
 * needs — searching a catalogued book never opens it, because the text is
 * already here.
 *
 * Honest limits, by design:
 * - a page with no text layer is recorded as `""` and never probed for pixels,
 *   so a pure scan yields metadata only ("image-only or blank" is not claimed
 *   either way — `imageProbe` stays off);
 * - the walk has a wall clock (`PDF_CATALOGUE_BUDGET_MS`); a book too big to
 *   finish is cached `complete: false` with the pages it managed;
 * - the cache is disposable state, keyed by absolute path + size + mtime, so a
 *   replaced file misses and a corrupt file is rebuilt, never trusted.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { createHash } from "node:crypto";
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { PATHS } from "../../../config.ts";
import {
	PDF_CATALOGUE_BUDGET_MS,
	PDF_CATALOGUE_MAX_OUTLINE,
	PDF_CATALOGUE_PAGE_TEXT_CAP,
	PDF_CATALOGUE_SUMMARY_MAX_PAGES,
} from "../../core/pdf-limits.ts";
import { documentToMarkdown } from "./pdf-markdown.ts";

export interface PdfCataloguePage {
	page: number;
	chars: number;
	/** Page text as Markdown, capped at PDF_CATALOGUE_PAGE_TEXT_CAP. "" = no text
	 *  layer on this page (nothing is claimed about what it draws). */
	text: string;
}

export interface PdfCatalogueOutlineEntry {
	title: string;
	page: number;
}

export interface PdfCatalogue {
	version: 1;
	/** Absolute path the catalogue belongs to — cache identity, never sent to a model. */
	path: string;
	sizeBytes: number;
	mtimeMs: number;
	pageCount: number;
	pagesWithText: number;
	textChars: number;
	/** false = the wall clock cut the walk short; `pages` holds what finished. */
	complete: boolean;
	outline: PdfCatalogueOutlineEntry[];
	pages: PdfCataloguePage[];
}

const DIRECTORY = () => path.join(/* turbopackIgnore: true */ PATHS.data, "pdf-index");

/** Stable cache name for one file VERSION: a rewritten or replaced PDF misses. */
function catalogueFile(absPath: string, sizeBytes: number, mtimeMs: number): string {
	const key = createHash("sha1").update(`${absPath}\u0000${sizeBytes}\u0000${Math.round(mtimeMs)}`).digest("hex").slice(0, 16);
	return path.join(DIRECTORY(), `${key}.json`);
}

function isCatalogue(value: unknown): value is PdfCatalogue {
	if (typeof value !== "object" || value === null) return false;
	const c = value as Partial<PdfCatalogue>;
	return c.version === 1
		&& typeof c.path === "string"
		&& typeof c.pageCount === "number"
		&& typeof c.textChars === "number"
		&& Array.isArray(c.pages)
		&& Array.isArray(c.outline);
}

/** The cached catalogue for a file, or undefined when absent, corrupt, or
 *  belonging to a different version of the file. Never throws. */
export function readCatalogue(absPath: string): PdfCatalogue | undefined {
	try {
		const stat = fs.statSync(absPath);
		const file = catalogueFile(absPath, stat.size, stat.mtimeMs);
		const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
		if (!isCatalogue(parsed)) return undefined;
		if (parsed.path !== absPath || parsed.sizeBytes !== stat.size || Math.round(parsed.mtimeMs) !== Math.round(stat.mtimeMs)) return undefined;
		return parsed;
	} catch {
		return undefined;
	}
}

export function cataloguePath(absPath: string): string | undefined {
	try {
		const stat = fs.statSync(absPath);
		return catalogueFile(absPath, stat.size, stat.mtimeMs);
	} catch {
		return undefined;
	}
}

/** The outline's page numbers can only be resolved through the document's
 *  destination table, which a cached read no longer has — so this runs while
 *  the document is open, and a destination that will not resolve is dropped
 *  rather than guessed. */
async function readOutline(doc: PDFDocumentProxy): Promise<PdfCatalogueOutlineEntry[]> {
	const out: PdfCatalogueOutlineEntry[] = [];
	const walk = async (items: unknown, depth: number): Promise<void> => {
		if (depth > 4 || out.length >= PDF_CATALOGUE_MAX_OUTLINE || !Array.isArray(items)) return;
		for (const raw of items) {
			if (out.length >= PDF_CATALOGUE_MAX_OUTLINE) return;
			if (typeof raw !== "object" || raw === null) continue;
			const item = raw as { title?: unknown; dest?: unknown; items?: unknown };
			if (typeof item.title === "string" && item.title.trim()) {
				const page = await resolvePage(doc, item.dest);
				if (page !== null) out.push({ title: item.title.trim().slice(0, 200), page });
			}
			await walk(item.items, depth + 1);
		}
	};
	await walk(await doc.getOutline().catch(() => null), 0);
	return out;
}

async function resolvePage(doc: PDFDocumentProxy, dest: unknown): Promise<number | null> {
	try {
		const explicit = typeof dest === "string" ? await doc.getDestination(dest) : dest;
		if (!Array.isArray(explicit) || explicit.length === 0) return null;
		const index = await doc.getPageIndex(explicit[0] as never);
		return Number.isInteger(index) ? index + 1 : null;
	} catch {
		return null;
	}
}

/**
 * Build the catalogue from an ALREADY open document (the reader opens once, so
 * the index must not open the file a second time). Page by page: format, cap,
 * release — memory stays flat because nothing from earlier pages is held.
 */
export async function catalogueFromDoc(
	doc: PDFDocumentProxy,
	identity: { path: string; sizeBytes: number; mtimeMs: number },
	options: { signal?: AbortSignal; budgetMs?: number } = {},
): Promise<PdfCatalogue> {
	const { signal } = options;
	const deadline = Date.now() + (options.budgetMs ?? PDF_CATALOGUE_BUDGET_MS);
	const pages: PdfCataloguePage[] = [];
	let textChars = 0;
	let pagesWithText = 0;
	let complete = true;
	for (let page = 1; page <= doc.numPages; page++) {
		if (Date.now() > deadline) { complete = false; break; }
		signal?.throwIfAborted();
		const [converted] = await documentToMarkdown(doc, [page], signal, { imageProbe: false, cleanup: true });
		const text = converted?.kind === "text" ? converted.markdown.slice(0, PDF_CATALOGUE_PAGE_TEXT_CAP) : "";
		pages.push({ page, chars: text.length, text });
		textChars += text.length;
		if (text.length > 0) pagesWithText++;
	}
	return {
		version: 1,
		path: identity.path,
		sizeBytes: identity.sizeBytes,
		mtimeMs: identity.mtimeMs,
		pageCount: doc.numPages,
		pagesWithText,
		textChars,
		complete,
		outline: await readOutline(doc),
		pages,
	};
}

/** Persist a catalogue. Best effort: the index is a cache, so a failed write
 *  costs time, never correctness (a torn file fails the parse and is rebuilt). */
export function writeCatalogue(catalogue: PdfCatalogue): void {
	try {
		fs.mkdirSync(DIRECTORY(), { recursive: true });
		fs.writeFileSync(catalogueFile(catalogue.path, catalogue.sizeBytes, catalogue.mtimeMs), JSON.stringify(catalogue));
	} catch { /* cache only */ }
}

/** The catalogue's page → text map, the shape search and extract read. */
export function cataloguePageTexts(catalogue: PdfCatalogue): Map<number, string> {
	return new Map(catalogue.pages.map((p) => [p.page, p.text]));
}

/** The `--- Page N ---` slice of a catalogued document: pure text, so a page
 *  extraction costs no open, no parse and no memory at all. */
export function catalogueExtractText(catalogue: PdfCatalogue, pageSpec: string, parseSpec: (spec: string, total: number) => number[]): string {
	const wanted = parseSpec(pageSpec, catalogue.pageCount);
	if (wanted.length === 0) return "No pages selected — page spec matched nothing.";
	const byPage = cataloguePageTexts(catalogue);
	return wanted.map((n) => `--- Page ${n} ---\n${byPage.get(n) ?? ""}`).join("\n");
}

/** The readout the reader sees in place of a triage table: page count, the
 *  outline, and a thin first-lines index so it can pick pages to extract. */
export function catalogueSummary(catalogue: PdfCatalogue): string {
	const lines = [
		`CATALOGUE — indexed, not triaged (no page images were decoded): ${catalogue.pageCount} pages, ${catalogue.pagesWithText} with a text layer, ${catalogue.textChars} characters${catalogue.complete ? "" : " (INDEX INCOMPLETE: the time budget ran out, later pages are missing)"}.`,
	];
	if (catalogue.outline.length) {
		lines.push(`Outline (${catalogue.outline.length} entries):`);
		for (const entry of catalogue.outline.slice(0, 80)) lines.push(`  p${entry.page}: ${entry.title}`);
		if (catalogue.outline.length > 80) lines.push(`  … ${catalogue.outline.length - 80} more`);
	} else {
		lines.push("Outline: none (the document carries no bookmark tree — use the first lines below and pdf_search).");
	}
	if (catalogue.pagesWithText === 0) {
		lines.push("No page carries a text layer (a pure image scan): there is nothing to extract or search. Say so instead of inventing content; specific pages can still be rendered for visual reading with pdf_render.");
	} else {
		lines.push("First line of each page that has text (extract or search for content):");
		let shown = 0;
		let listed = 0;
		for (const page of catalogue.pages) {
			if (!page.text) continue;
			listed++;
			if (shown >= PDF_CATALOGUE_SUMMARY_MAX_PAGES) continue;
			shown++;
			const first = page.text.split("\n").find((line) => line.trim()) ?? "";
			lines.push(`  p${page.page} (${page.chars} chars): ${first.trim().slice(0, 100)}`);
		}
		if (listed > shown) lines.push(`  … ${listed - shown} more pages with text; pdf_search finds their content.`);
	}
	return lines.join("\n");
}
