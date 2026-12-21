/**
 * Large-PDF wave (owner decision 2026-12-21). A 103 MiB / 496-page scan got the
 * server SIGKILLed: every tool call opened the whole file, `pdfInfo` decoded
 * every page's images, and nothing was ever torn down. These pin the fix's
 * seams — the mode decision, the LLM-free catalogue (build, cache, identity,
 * search, extract) and the one-open session — on a synthetic PDF, so they run
 * anywhere without a fixture binary.
 */

import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { after, describe, it } from "node:test";
import {
	PDF_CATALOGUE_MIN_BYTES,
	PDF_CATALOGUE_MIN_PAGES,
	PDF_REFUSE_BYTES,
	pdfReadingDecision,
} from "../src/core/pdf-limits.ts";
import {
	catalogueExtractText,
	catalogueFromDoc,
	cataloguePageTexts,
	catalogueSummary,
	readCatalogue,
	writeCatalogue,
	type PdfCatalogue,
} from "../src/agent/subagents/pdf-catalogue.ts";
import { extractOf, infoOf, openPdfSession, parsePageSpec, searchPageTexts } from "../src/agent/subagents/pdf-ops.ts";

/** A minimal, VALID PDF (correct xref offsets) with one text page per entry. */
function makePdf(pageTexts: readonly string[]): Buffer {
	const objects: string[] = [];
	const fontNumber = 3 + pageTexts.length * 2;
	const kids = pageTexts.map((_, i) => `${3 + i * 2} 0 R`).join(" ");
	objects.push("<< /Type /Catalog /Pages 2 0 R >>");
	objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pageTexts.length} >>`);
	for (const [i, text] of pageTexts.entries()) {
		const content = 4 + i * 2;
		objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontNumber} 0 R >> >> /Contents ${content} 0 R >>`);
		const stream = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
		objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
	}
	objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
	let body = "%PDF-1.4\n";
	const offsets: number[] = [];
	for (const [i, object] of objects.entries()) {
		offsets.push(body.length);
		body += `${i + 1} 0 obj\n${object}\nendobj\n`;
	}
	const xrefStart = body.length;
	body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
	for (const offset of offsets) body += `${String(offset).padStart(10, "0")} 00000 n \n`;
	body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
	return Buffer.from(body, "latin1");
}

const PAGES = [
	"Alpha chapter one opens the tale with a lantern",
	"Beta chapter two carries the voyage onward",
	"Gamma chapter three closes with a letter",
];

const directory = fs.mkdtempSync(path.join(os.tmpdir(), "lh-pdf-catalogue-"));
after(() => fs.rmSync(directory, { recursive: true, force: true }));

function writeSample(name: string, pages: readonly string[] = PAGES): string {
	const file = path.join(directory, name);
	fs.writeFileSync(file, makePdf(pages));
	return file;
}

async function catalogued(file: string, options: { path?: string } = {}): Promise<PdfCatalogue> {
	const session = await openPdfSession(file);
	try {
		const stat = fs.statSync(file);
		return await catalogueFromDoc(session.doc, { path: options.path ?? file, sizeBytes: stat.size, mtimeMs: stat.mtimeMs });
	} finally {
		await session.close();
	}
}

describe("pdfReadingDecision — the size/page ladder", () => {
	const MiB = 1024 * 1024;
	it("triages a small document", () => {
		assert.equal(pdfReadingDecision({ sizeBytes: 2 * MiB }).mode, "full");
		assert.equal(pdfReadingDecision({ sizeBytes: 2 * MiB, pageCount: PDF_CATALOGUE_MIN_PAGES }).mode, "full");
	});

	it("catalogues on EITHER axis", () => {
		const bySize = pdfReadingDecision({ sizeBytes: PDF_CATALOGUE_MIN_BYTES + 1 });
		assert.equal(bySize.mode, "catalogue");
		assert.match(bySize.reason, /indexed rather than fully triaged/);
		const byPages = pdfReadingDecision({ sizeBytes: 4 * MiB, pageCount: PDF_CATALOGUE_MIN_PAGES + 1 });
		assert.equal(byPages.mode, "catalogue");
		assert.match(byPages.reason, new RegExp(`301 pages \\(over ${PDF_CATALOGUE_MIN_PAGES}\\)`));
	});

	it("refuses past the ceiling before anything is parsed, and refuses an empty file", () => {
		const over = pdfReadingDecision({ sizeBytes: PDF_REFUSE_BYTES + 1 });
		assert.equal(over.mode, "refused");
		assert.match(over.reason, /refuses PDFs over 512 MiB/);
		assert.equal(pdfReadingDecision({ sizeBytes: 0 }).mode, "refused");
	});
});

describe("the catalogue — built without a model, read from disk", () => {
	it("indexes every page's text and reports it in the summary", async () => {
		const file = writeSample("book.pdf");
		const catalogue = await catalogued(file);
		assert.equal(catalogue.pageCount, 3);
		assert.equal(catalogue.pagesWithText, 3);
		assert.equal(catalogue.complete, true);
		assert.deepEqual(catalogue.pages.map((p) => p.page), [1, 2, 3]);
		assert.match(catalogue.pages[0]!.text, /Alpha chapter one/);
		const summary = catalogueSummary(catalogue);
		assert.match(summary, /CATALOGUE — indexed, not triaged/);
		assert.match(summary, /p1 \(.* chars\): Alpha chapter one/);
	});

	it("searches cached text without opening the file, and extracts a page slice", async () => {
		const file = writeSample("search.pdf");
		const catalogue = await catalogued(file);
		const hits = searchPageTexts(cataloguePageTexts(catalogue), "voyage", { contextLines: 0, literal: true });
		assert.equal(hits.length, 1);
		assert.equal(hits[0]!.page, 2);
		const slice = catalogueExtractText(catalogue, "2", parsePageSpec);
		assert.match(slice, /^--- Page 2 ---/);
		assert.match(slice, /Beta chapter two/);
		assert.doesNotMatch(slice, /Alpha/);
	});

	it("caches by file identity: a rebuilt file misses, a stale cache is not trusted", async () => {
		const file = writeSample("identity.pdf");
		const catalogue = await catalogued(file);
		writeCatalogue(catalogue);
		assert.ok(readCatalogue(file), "the just-built index is found");

		// Rewrite the file: size/mtime are part of the cache key.
		fs.writeFileSync(file, makePdf([...PAGES, "Delta chapter four is appended"]));
		const future = new Date(Date.now() + 5_000);
		fs.utimesSync(file, future, future);
		assert.equal(readCatalogue(file), undefined, "a changed file never reads the old index");

		// A catalogue whose identity disagrees with the file is rejected too.
		const forged = { ...catalogue, sizeBytes: catalogue.sizeBytes + 1 };
		writeCatalogue(forged);
		assert.equal(readCatalogue(file), undefined, "an identity mismatch is a miss, not a lie");
		assert.equal(readCatalogue(path.join(directory, "absent.pdf")), undefined);
	});

	it("records a page with no text layer as empty and says so", async () => {
		const catalogue = await catalogued(writeSample("blank.pdf", [""]));
		assert.equal(catalogue.pagesWithText, 0);
		assert.match(catalogueSummary(catalogue), /No page carries a text layer/);
	});
});

describe("one session for a document (the leak the wave fixed)", () => {
	it("drives info, extract and search through a single open, then closes once", async () => {
		const file = writeSample("session.pdf");
		const session = await openPdfSession(file);
		try {
			assert.equal(session.pageCount, 3);
			const info = await infoOf(session.doc, file);
			assert.equal(info.page_count, 3);
			assert.equal(info.pages[0]!.text_length > 0, true);
			assert.match(await extractOf(session.doc, "3"), /Gamma chapter three/);
		} finally {
			await session.close();
			await session.close(); // idempotent: the loop's finally may fire twice
		}
	});
});
