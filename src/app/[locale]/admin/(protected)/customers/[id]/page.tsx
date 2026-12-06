import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus, UserX } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { formatDate, formatMoney, whatsappLink } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { getCustomer } from "@/features/reservations/customers";
import { operationsMessages } from "@/features/reservations/messages";
import { setBlacklistAction } from "@/features/reservations/actions";
import { CustomerForm } from "@/features/reservations/components/customer-form";
import { CustomerDocuments } from "@/features/reservations/components/customer-documents";
import { IdScanner } from "@/features/reservations/components/id-scanner";
import { DOCUMENT_SLOTS, getCustomerDocuments } from "@/features/reservations/documents";
import { Alert, Field, Input } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/shared/page-header";
import { PageSkeleton } from "@/components/shared/access-denied";
import { StatusBadge } from "@/components/shared/status-badge";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

const isPassport = (type: string | null, docs: { type: string }[]) => type === "passport" || docs.some((d) => d.type === "passport");

export default function CustomerPage(props: PageProps<"/[locale]/admin/customers/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CustomerDetail {...props} />
    </Suspense>
  );
}

async function CustomerDetail({ params, searchParams }: PageProps<"/[locale]/admin/customers/[id]">) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const { id } = await params;
  const query = await searchParams;
  const [data, messages] = await Promise.all([getCustomer(id), operationsMessages(locale)]);
  if (!data) notFound();
  const documents = await getCustomerDocuments(data.customer.id);
  // A passport customer: its photo page is shown with the other documents.
  const passport = isPassport(data.customer.id_document_type, documents);
  const slots = [...DOCUMENT_SLOTS, ...(passport ? [{ type: "passport", side: "front" } as const] : [])].map((s) => {
    const doc = documents.find((d) => d.type === s.type && d.side === s.side);
    return { ...s, label: s.type === "passport" ? t("customers.documents.slots.passport_front") : t(`customers.documents.slots.${s.type}_${s.side}`), doc: doc ? { id: doc.id, url: doc.url } : null };
  });
  const { customer: c, history, stats } = data;
  const canBlacklist = hasRole(staff, ROLES.managers);
  const statItems = [
    { label: t("customers.stats.bookings"), value: String(stats.bookings) },
    { label: t("customers.stats.completed"), value: String(stats.completed) },
    { label: t("customers.stats.days"), value: String(stats.days) },
    { label: t("customers.stats.revenue"), value: formatMoney(stats.revenue, locale) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={c.full_name}
        description={<bdi dir="ltr">{formatPhone(c.phone)}</bdi>}
        back={{ href: `/${locale}/admin/customers`, label: t("customers.back") }}
        actions={
          <>
            <a href={whatsappLink(c.whatsapp ?? c.phone)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp" })}>
              <WhatsAppIcon />
              WhatsApp
            </a>
            <Link href={`/${locale}/admin/reservations/new`} className={buttonVariants()}>
              <Plus aria-hidden />
              {t("reservations.new")}
            </Link>
          </>
        }
      />

      {query.done === "blacklisted" && <Alert tone="success">{t("customers.done.blacklisted")}</Alert>}
      {query.done === "unblacklisted" && <Alert tone="success">{t("customers.done.unblacklisted")}</Alert>}
      {c.is_blacklisted && (
        <Alert>
          <span className="flex gap-2">
            <UserX aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("reservations.blacklisted", { reason: c.blacklist_reason ?? "—" })}
          </span>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statItems.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-4">
              <p className="font-display text-2xl font-semibold text-ink tabular">{s.value}</p>
              <p className="text-sm text-muted">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <CustomerForm locale={locale} messages={messages} customer={c} />

        <aside className="flex flex-col gap-5">
          <Card>
            <CardHeader>
              <CardTitle>{t("customers.documents.title")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <IdScanner locale={locale} messages={messages} mode={{ kind: "customer", customerId: c.id }} />
              <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">{t("scan.licenseNote")}</p>
              <CustomerDocuments
                locale={locale}
                customerId={c.id}
                slots={slots}
                canDelete={canBlacklist}
                labels={{
                  hint: t("customers.documents.hint"),
                  take: t("customers.documents.take"),
                  replace: t("customers.documents.replace"),
                  remove: t("customers.documents.remove"),
                  removeConfirm: t("customers.documents.removeConfirm"),
                  failed: t("customers.documents.failed"),
                  open: t("customers.documents.open"),
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("customers.sections.history")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 pt-3">
              {history.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-muted">{t("customers.noHistory")}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {history.map((r) => (
                    <li key={r.id}>
                      <Link href={`/${locale}/admin/reservations/${r.id}`} className="flex flex-col gap-1 px-5 py-3 hover:bg-gold-50/40">
                        <div className="flex items-center justify-between gap-2">
                          <bdi dir="ltr" className="text-sm font-semibold text-ink">{r.reference}</bdi>
                          <StatusBadge status={r.status} label={t(`status.${r.status}`)} />
                        </div>
                        <p className="text-xs text-muted">
                          {r.vehicles ? `${r.vehicles.brand} ${r.vehicles.model}` : "—"} · {formatDate(r.start_at, locale)} – {formatDate(r.end_at, locale)}
                        </p>
                        <p className="text-sm font-medium text-ink tabular">{formatMoney(Number(r.total_mad), locale)}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {canBlacklist && (
            <Card>
              <CardHeader>
                <CardTitle>{t("customers.sections.blacklist")}</CardTitle>
                <p className="text-sm text-muted">{t("customers.blacklistHint")}</p>
              </CardHeader>
              <CardContent>
                <form action={setBlacklistAction} className="flex flex-col gap-3">
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="blacklisted" value={c.is_blacklisted ? "0" : "1"} />
                  {!c.is_blacklisted && (
                    <Field id="reason" label={t("customers.fields.reason")}>
                      <Input id="reason" name="reason" maxLength={300} />
                    </Field>
                  )}
                  <ConfirmSubmit
                    confirm={c.is_blacklisted ? t("customers.blacklistRemove") : t("customers.blacklistConfirm")}
                    variant={c.is_blacklisted ? "secondary" : "danger"}
                    size="md"
                  >
                    {c.is_blacklisted ? t("customers.blacklistRemove") : t("customers.blacklistAdd")}
                  </ConfirmSubmit>
                </form>
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
