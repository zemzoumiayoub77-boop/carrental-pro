import type { NextRequest } from "next/server";
import writeXlsxFile from "write-excel-file/node";
import { authorizeAction } from "@/lib/auth/action-guard";
import { ROLES } from "@/lib/auth/dal";
import { companyParts } from "@/lib/datetime";
import { getTranslator } from "@/i18n/messages";
import { parseLocale } from "@/features/auth/schemas";
import { getFinancialReport, listDepositsHeld, listExpenses } from "@/features/finance/queries";
import { buildReportWorkbook } from "@/features/finance/workbook";
import { periodSchema, resolvePeriod } from "@/features/finance/schemas";

/**
 * Financial report as a real .xlsx file (managers and owner only).
 * Same figures as the on-screen report: computed by financial_report().
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/[locale]/admin/reports/export">) {
  const locale = parseLocale((await ctx.params).locale);
  const auth = await authorizeAction(ROLES.managers);
  if (!auth) return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });

  const today = companyParts(new Date().toISOString()).date;
  const sp = request.nextUrl.searchParams;
  const { from, to } = resolvePeriod(periodSchema.parse({ from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined }), today);

  const [t, report, expenses, deposits] = await Promise.all([
    getTranslator(locale),
    getFinancialReport(from, to),
    listExpenses({ from, to, page: 1 }, { all: true }),
    listDepositsHeld(),
  ]);

  const sheets = buildReportWorkbook({ t, locale, report, expenses: expenses.rows, deposits });
  const buffer = await writeXlsxFile(sheets, { fontFamily: "Calibri", fontSize: 11 }).toBuffer();

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="rapport-financier_${from}_${to}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
