/**
 * HOW MUCH PDF THIS APP AGREES TO PARSE (owner decision 2026-12-21).
 *
 * A 103 MiB / 496-page Internet Archive scan killed the server: opening it
 * costs ~700 MB RSS (pdfjs parses the whole file), the shipped triage walked
 * every page's TEXT and OPERATOR LIST — which decodes the page images — and
 * peaked over 4.4 GB on a 16 GB machine with no swap. The kernel SIGKILLed the
 * Next server child mid-job. A text-only pass over the same 496 pages takes
 * 1.7 s and does not grow RSS at all, so size decides the READING STRATEGY,
 * never whether the learner may have their book:
 *
 *   ≤ 64 MiB and ≤ 300 pages → full triage (per-page signals + image counts)
 *   bigger (either axis)     → CATALOGUE: text-only index, no operator lists
 *   > 512 MiB                → honest refusal (the open alone would not fit)
 *
 * The refusal ceiling is about the whole-file open this app still performs:
 * measured cost is ~6.8× the file's size in RSS (~3.4 GB at the ceiling on the
 * machine above). It drops the moment a range transport replaces the whole-file
 * read; the catalogue path does not depend on it.
 *
 * PURE/browser-safe: constants and arithmetic only, so the settings UI, the
 * tools and the tests share one answer.
 */

/** Above this a document is catalogued, not triaged. Also the reader's own
 *  "size class" is by pages, so both axes are checked. */
export const PDF_CATALOGUE_MIN_BYTES = 64 * 1024 * 1024;
export const PDF_CATALOGUE_MIN_PAGES = 300;

/** The hard refusal: no parse is attempted at all. */
export const PDF_REFUSE_BYTES = 512 * 1024 * 1024;

/** How much of ONE page's text the catalogue keeps (a page longer than this is
 *  a pathology, and the index must stay a few MB, not a few hundred). */
export const PDF_CATALOGUE_PAGE_TEXT_CAP = 32 * 1024;

/** The catalogue's own wall clock: a 5 000-page book must not run forever. The
 *  best-effort index keeps what it finished and says so (`complete: false`). */
export const PDF_CATALOGUE_BUDGET_MS = 120_000;

/** Outline entries kept (a 2 000-chapter book gets its first 500). */
export const PDF_CATALOGUE_MAX_OUTLINE = 500;

/** First-line rows the catalogue readout prints. A 496-page book's index is
 *  ~54 KB of text otherwise, well past the extract cap the reader already
 *  respects; the rest stay one `pdf_search` away. */
export const PDF_CATALOGUE_SUMMARY_MAX_PAGES = 200;

export type PdfReadingMode = "full" | "catalogue" | "refused";

export interface PdfReadingDecision {
	mode: PdfReadingMode;
	/** The human line the tool result carries — the reader is told WHY. */
	reason: string;
}

function formatMiB(bytes: number): string {
	return `${(bytes / (1024 * 1024)).toFixed(0)} MiB`;
}

/**
 * The one decision every pdf entry point shares. `pageCount` is optional: the
 * size axis needs no parse, the page axis needs the document opened, so the
 * reader asks twice — cheaply at admission, then again once it knows the count
 * (a small file with 2 000 pages still becomes a catalogue).
 */
export function pdfReadingDecision(input: { sizeBytes: number; pageCount?: number }): PdfReadingDecision {
	const { sizeBytes, pageCount } = input;
	if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
		return { mode: "refused", reason: "the file is empty" };
	}
	if (sizeBytes > PDF_REFUSE_BYTES) {
		return {
			mode: "refused",
			reason: `it is ${formatMiB(sizeBytes)}; the reader refuses PDFs over ${formatMiB(PDF_REFUSE_BYTES)} (opening one this large does not fit in memory). Split the document or extract the part you need.`,
		};
	}
	if (sizeBytes > PDF_CATALOGUE_MIN_BYTES) {
		return {
			mode: "catalogue",
			reason: `it is ${formatMiB(sizeBytes)} (over ${formatMiB(PDF_CATALOGUE_MIN_BYTES)}), so it is indexed rather than fully triaged`,
		};
	}
	if (pageCount !== undefined && pageCount > PDF_CATALOGUE_MIN_PAGES) {
		return {
			mode: "catalogue",
			reason: `it has ${pageCount} pages (over ${PDF_CATALOGUE_MIN_PAGES}), so it is indexed rather than fully triaged`,
		};
	}
	return { mode: "full", reason: "small enough for a full triage" };
}
