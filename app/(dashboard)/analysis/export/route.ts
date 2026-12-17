import * as XLSX from "xlsx";
import { exportRows, view } from "@/lib/analysis-data";
import { resultsWhere } from "@/lib/analysis-filter";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Downloads the analyses matching the Results filter as an Excel workbook or a CSV file. */
export async function GET(request: Request) {
  if (!(await getUser())) return new Response("Not signed in.", { status: 401 });
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams);
  const rows = (await db.siteAnalysis.findMany({ where: resultsWhere(params), orderBy: { createdAt: "desc" }, take: 2000, include: { client: { select: { businessName: true } } } })).map(view);
  const { head, main, problemsHead, problems } = exportRows(rows);
  const stamp = new Date().toISOString().slice(0, 10);

  const sheet = XLSX.utils.aoa_to_sheet([head, ...main]);
  sheet["!cols"] = head.map((h) => ({ wch: /Website|Top opportunities|Technology|social|Error/i.test(h) ? 42 : /Business|Email|Lead/i.test(h) ? 28 : 16 }));
  if (url.searchParams.get("format") === "csv") {
    // The byte order mark lets Excel read accented letters correctly.
    return new Response(`﻿${XLSX.utils.sheet_to_csv(sheet)}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="website-analysis-${stamp}.csv"` } });
  }
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Analysis");
  const issues = XLSX.utils.aoa_to_sheet([problemsHead, ...problems]);
  issues["!cols"] = [{ wch: 42 }, { wch: 28 }, { wch: 14 }, { wch: 10 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(book, issues, "Problems");
  const file = XLSX.write(book, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Response(new Uint8Array(file), { headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": `attachment; filename="website-analysis-${stamp}.xlsx"` } });
}
