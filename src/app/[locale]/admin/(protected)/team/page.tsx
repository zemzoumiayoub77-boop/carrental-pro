import { Suspense } from "react";
import { UserPlus } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff, ROLES, hasRole } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { listTeam } from "@/features/team/team.server";
import { managementMessages } from "@/features/team/messages";
import { InviteForm, MemberActions } from "@/features/team/components/team-forms";
import { getCompany } from "@/features/public/queries";
import { Alert } from "@/components/ui/form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function TeamPage({ searchParams }: PageProps<"/[locale]/admin/team">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Team searchParams={searchParams} />
    </Suspense>
  );
}

const DONE = ["roleSaved", "deactivated", "reactivated", "revoked"] as const;

async function Team({ searchParams }: { searchParams: PageProps<"/[locale]/admin/team">["searchParams"] }) {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.owner)) return <AccessDenied />;

  const [members, messages, company, query] = await Promise.all([
    listTeam(),
    managementMessages(locale),
    getCompany(),
    searchParams,
  ]);
  const done = DONE.find((d) => d === query.done);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("team.title")} description={t("team.subtitle")} />
      {done && <Alert tone="success">{t(`team.done.${done}`)}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus aria-hidden className="size-5 text-gold-700" />
            {t("team.invite.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <InviteForm locale={locale} messages={messages} company={company.name} />
        </CardContent>
      </Card>

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-[var(--radius-card)] border border-slate-200 bg-white">
        {members.map((m) => {
          const status = !m.isActive ? "inactive" : m.invited ? "invited" : "active";
          const self = m.id === staff.id;
          return (
            <li key={m.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="font-semibold text-ink">
                  {m.fullName}
                  {self && <span className="ms-1 text-sm font-normal text-muted">({t("team.you")})</span>}
                </p>
                {m.email && <bdi dir="ltr" className="block break-all text-sm text-muted">{m.email}</bdi>}
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-ink px-2 py-0.5 font-medium text-gold-400">{t(`roles.${m.role}`)}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-medium ring-1 ring-inset",
                      status === "active" && "bg-emerald-50 text-emerald-800 ring-emerald-200",
                      status === "invited" && "bg-amber-50 text-amber-800 ring-amber-200",
                      status === "inactive" && "bg-slate-100 text-slate-600 ring-slate-200",
                    )}
                  >
                    {t(`team.status.${status}`)}
                  </span>
                  <span className="text-muted">
                    {t("team.columns.lastSignIn")} : {m.lastSignInAt ? formatDateTime(m.lastSignInAt, locale) : t("team.never")}
                  </span>
                </div>
              </div>
              {!self && (
                <MemberActions
                  locale={locale}
                  messages={messages}
                  company={company.name}
                  member={{ id: m.id, role: m.role, isActive: m.isActive, invited: m.invited, fullName: m.fullName }}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
