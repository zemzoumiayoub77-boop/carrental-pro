import type { Cell, Row, Sheet } from "write-excel-file/node";
import type { Locale } from "@/i18n/config";
import type { Translator } from "@/i18n/translator";
import type { DepositHeldRow, ExpenseRow, FinancialReport } from "./queries";

const MONEY = "#,##0.00";
const DATE = "dd/mm/yyyy";
const HEADER = { fontWeight: "bold", backgroundColor: "#101010", color: "#C6A15B" } as const;

const head = (labels: string[]): Row => labels.map((value) => ({ value, ...HEADER }));
const money = (value: number, bold = false): Cell => ({ value, type: Number, format: MONEY, ...(bold ? { fontWeight: "bold" } : {}) });
const text = (value: string | null | undefined): Cell => ({ value: value ?? "", type: String });
/** YYYY-MM-DD (company calendar day) → Excel date. */
const day = (value: string): Cell => ({ value: new Date(`${value.slice(0, 10)}T12:00:00Z`), type: Date, format: DATE });

/**
 * Pure function: report data → workbook sheets (tested without a database).
 * Sheet names are limited to 31 characters by Excel.
 */
export function buildReportWorkbook({
  t,
  locale,
  report: r,
  expenses,
  deposits,
}: {
  t: Translator;
  locale: Locale;
  report: FinancialReport;
  expenses: ExpenseRow[];
  deposits: DepositHeldRow[];
}): Sheet<never>[] {
  const rtl = locale === "ar";
  const name = (s: string) => s.slice(0, 31);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const common = { rightToLeft: rtl, stickyRowsCount: 1 } as const;

  const summary: Row[] = [
    [{ value: t("finance.reports.title"), fontWeight: "bold", fontSize: 14 }, null],
    [text(t("finance.reports.from")), day(r.from)],
    [text(t("finance.reports.to")), day(r.to)],
    [null, null],
    [text(t("finance.reports.revenue")), money(r.revenueMad, true)],
    [text(t("finance.reports.expenses")), money(r.expensesMad)],
    [text(t("finance.reports.profit")), money(r.profitMad, true)],
    [text(t("finance.reports.booked")), money(r.bookedMad)],
    [text(t("finance.reports.bookings", { count: r.bookings, days: r.rentalDays })), null],
    [null, null],
    [text(t("finance.reports.depositsIn")), money(r.depositsInMad)],
    [text(t("finance.reports.depositsOut")), money(r.depositsOutMad)],
    [text(t("finance.reports.depositsHeld")), money(r.depositsHeldMad)],
    [text(t("finance.reports.toCollect")), money(r.toCollectMad)],
    [null, null],
    [{ value: t("finance.reports.byMethodTitle"), fontWeight: "bold" }, null],
    ...Object.entries(r.byMethod).map(([m, v]): Row => [text(t(`payments.methods.${m as "cash"}`)), money(v ?? 0)]),
    [null, null],
    [{ value: t("finance.reports.byCategoryTitle"), fontWeight: "bold" }, null],
    ...r.byCategory.map((c): Row => [text(t(`finance.categories.${c.category}`)), money(c.amountMad)]),
    [null, null],
    [{ value: t("finance.reports.cashNote"), wrap: true }, null],
  ];

  const monthly: Row[] = [
    head([t("finance.reports.month"), t("finance.reports.revenue"), t("finance.reports.expenses"), t("finance.reports.profit")]),
    ...r.monthly.map((m): Row => [{ value: new Date(`${m.month}T12:00:00Z`), type: Date, format: "mm/yyyy" }, money(m.revenueMad), money(m.expensesMad), money(m.profitMad)]),
    [
      { value: t("finance.reports.total"), fontWeight: "bold" },
      money(sum(r.monthly.map((m) => m.revenueMad)), true),
      money(sum(r.monthly.map((m) => m.expensesMad)), true),
      money(sum(r.monthly.map((m) => m.profitMad)), true),
    ],
  ];

  const vehicles: Row[] = [
    head([t("finance.reports.vehicle"), t("finance.reports.plate"), t("finance.reports.days"), t("finance.reports.revenue"), t("finance.reports.expenses"), t("finance.reports.profit")]),
    ...r.byVehicle.map((v): Row => [text(v.label), text(v.plate), { value: v.rentalDays, type: Number }, money(v.revenueMad), money(v.expensesMad), money(v.profitMad)]),
  ];

  const c = (k: "date" | "category" | "description" | "vehicle" | "method" | "by" | "amount") => t(`finance.expenses.columns.${k}`);
  const expenseRows: Row[] = [
    head([c("date"), c("category"), c("description"), c("vehicle"), t("finance.expenses.fields.supplier"), c("method"), c("by"), c("amount")]),
    ...expenses
      .filter((e) => !e.voidedAt)
      .map((e): Row => [
        day(e.spentOn),
        text(t(`finance.categories.${e.category}`)),
        text(e.description),
        text(e.vehicleLabel),
        text(e.supplier),
        text(t(`payments.methods.${e.method}`)),
        text(e.recordedBy),
        money(e.amountMad),
      ]),
  ];

  const d = (k: "reference" | "customer" | "vehicle" | "return" | "status" | "held") => t(`finance.reports.depositColumns.${k}`);
  const depositRows: Row[] = [
    head([d("reference"), d("customer"), t("contact.phone"), d("vehicle"), t("finance.reports.plate"), d("return"), d("status"), d("held")]),
    ...deposits.map((x): Row => [
      text(x.reference),
      text(x.customerName),
      text(x.customerPhone),
      text(x.vehicleLabel),
      text(x.plate),
      { value: new Date(x.endAt), type: Date, format: "dd/mm/yyyy hh:mm" },
      text(t(`status.${x.status}`)),
      money(x.heldMad),
    ]),
  ];

  return [
    { data: summary, sheet: name(t("finance.reports.sheetSummary")), rightToLeft: rtl, columns: [{ width: 44 }, { width: 18 }] },
    { data: monthly, sheet: name(t("finance.reports.sheetMonthly")), ...common, columns: [{ width: 14 }, { width: 18 }, { width: 18 }, { width: 18 }] },
    { data: vehicles, sheet: name(t("finance.reports.sheetVehicles")), ...common, columns: [{ width: 30 }, { width: 16 }, { width: 12 }, { width: 18 }, { width: 18 }, { width: 18 }] },
    { data: expenseRows, sheet: name(t("finance.reports.sheetExpenses")), ...common, columns: [{ width: 12 }, { width: 18 }, { width: 40 }, { width: 30 }, { width: 20 }, { width: 14 }, { width: 18 }, { width: 14 }] },
    { data: depositRows, sheet: name(t("finance.reports.sheetDeposits")), ...common, columns: [{ width: 14 }, { width: 24 }, { width: 16 }, { width: 28 }, { width: 14 }, { width: 18 }, { width: 14 }, { width: 14 }] },
  ];
}
