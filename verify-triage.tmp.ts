import * as fs from "node:fs";
import { pdfReadingDecision } from "./src/core/pdf-limits.ts";
import { infoOf, openPdfSession } from "./src/agent/subagents/pdf-ops.ts";

const file = process.argv[2]!;
const mb = () => Math.round(process.memoryUsage().rss / 1048576);
const stat = fs.statSync(file);
const bySize = pdfReadingDecision({ sizeBytes: stat.size });
console.log(`size=${(stat.size / 1048576).toFixed(1)} MiB → ${bySize.mode} (${bySize.reason})`);
const t0 = Date.now();
const session = await openPdfSession(file);
const decision = pdfReadingDecision({ sizeBytes: stat.size, pageCount: session.pageCount });
console.log(`opened: ${session.pageCount} pages rss=${mb()}MB → ${decision.mode} (${decision.reason})`);
const info = await infoOf(session.doc, file);
await session.close();
console.log(`full triage: ${info.page_count} pages, meanText=${info.mean_text_length}, ${((Date.now() - t0) / 1000).toFixed(1)}s, rss=${mb()}MB`);
