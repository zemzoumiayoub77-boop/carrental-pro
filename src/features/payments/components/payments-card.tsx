import Link from "next/link";
import { ReceiptText } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Messages, Translator } from "@/i18n/translator";
import { formatDateTime, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { PaymentLine, PaymentSummary } from "../queries";
import { PaymentStatusBadge } from "./payment-status-badge";
import { RecordPaymentForm, VoidPaymentForm } from "./payment-forms";

/** Ledger, status and payment form for one reservation (server component). */
export function PaymentsCard({
  locale,
  t,
  messages,
  reservationId,
  summary,
  payments,
  canVoid,
  canRecord,
  today,
  now,
}: {
  locale: Locale;
  t: Translator;
  messages: Partial<Messages>;
  reservationId: string;
  summary: PaymentSummary;
  payments: PaymentLine[];
  canVoid: boolean;
  canRecord: boolean;
  today: string;
  now: string;
}) {
  const money = (n: number) => formatMoney(n, locale);
  const outgoing = (k: PaymentLine["kind"]) => k === "refund" || k === "deposit_refund";

  return (
    <Card id="payments" className="scroll-mt-24">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{t("payments.title")}</CardTitle>
        <PaymentStatusBadge status={summary.status} label={t(`payments.status.${summary.status}`)} />
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Figure label={t("payments.total")} value={money(summary.totalMad)} />
          <Figure label={t("payments.paid")} value={money(summary.paidMad)} />
          <Figure label={t("payments.balance")} value={money(summary.balanceMad)} strong={summary.balanceMad > 0} />
          <Figure label={t("payments.depositHeld")} value={money(summary.depositHeldMad)} />
        </dl>

        {payments.length === 0 ? (
          <p className="text-sm text-muted">{t("payments.none")}</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-[var(--radius-control)] border border-slate-200">
            {payments.map((p) => (
              <li key={p.id} className={cn("flex flex-col gap-2 px-3 py-3 text-sm", p.voidedAt && "bg-slate-50")}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className={cn("font-medium text-ink", p.voidedAt && "text-muted line-through")}>
                      {t(`payments.kinds.${p.kind}`)} · {t(`payments.methods.${p.method}`)}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDateTime(p.receivedAt, locale)}
                      {p.recordedBy && ` · ${t("payments.recordedBy")} ${p.recordedBy}`}
                      {" · "}
                      <bdi dir="ltr">{p.receiptNumber}</bdi>
                      {p.reference && (
                        <>
                          {" · "}
                          <bdi dir="ltr">{p.reference}</bdi>
                        </>
                      )}
                    </p>
                    {p.note && <p className="mt-1 whitespace-pre-line text-slate-700">{p.note}</p>}
                    {p.voidedAt && (
                      <p className="mt-1 text-xs font-medium text-red-700">
                        {t("payments.voidedBy", {
                          name: p.voidedBy ?? "—",
                          date: formatDateTime(p.voidedAt, locale),
                          reason: p.voidReason ?? "",
                        })}
                      </p>
                    )}
                  </div>
                  <p className={cn("font-semibold tabular", p.voidedAt ? "text-muted line-through" : outgoing(p.kind) ? "text-red-700" : "text-ink")}>
                    {outgoing(p.kind) ? "−" : ""}
                    {money(p.amountMad)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/${locale}/admin/payments/${p.id}/receipt`}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-gold-700 hover:bg-gold-50"
                  >
                    <ReceiptText aria-hidden className="size-3.5" />
                    {t("payments.receipt")}
                  </Link>
                  {p.voidedAt ? (
                    <span className="text-xs font-medium text-muted">{t("payments.voided")}</span>
                  ) : (
                    canVoid && <VoidPaymentForm locale={locale} messages={messages} paymentId={p.id} reservationId={reservationId} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {canRecord && (
          <details className="group rounded-[var(--radius-control)] border border-gold-300 p-3" open={payments.length === 0}>
            <summary className="cursor-pointer text-sm font-semibold text-ink marker:text-gold-600">{t("payments.record")}</summary>
            <div className="mt-3">
              <RecordPaymentForm
                locale={locale}
                messages={messages}
                reservationId={reservationId}
                suggestedAmount={summary.balanceMad}
                today={today}
                now={now}
              />
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function Figure({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-[var(--radius-control)] bg-mist px-3 py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("font-semibold tabular", strong ? "text-gold-700" : "text-ink")}>{value}</dd>
    </div>
  );
}
