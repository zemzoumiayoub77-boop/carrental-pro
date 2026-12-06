import { Suspense } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PushSetup } from "@/features/notifications/components/push-setup";
import { pushLabels } from "@/features/notifications/push-labels";
import { Alert } from "@/components/ui/form";
import { MfaSetup } from "@/features/auth/components/mfa-setup";
import { NewPasswordForm } from "@/features/auth/components/auth-forms";

export default function AccountPage({ searchParams }: PageProps<"/[locale]/admin/account">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[var(--radius-card)] bg-slate-200/60" />}>
      <Account searchParams={searchParams} />
    </Suspense>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/[locale]/admin/account">["searchParams"] }) {
  // The owner may land here before enrolling 2FA (that's the point).
  const staff = await requireStaff({ allowOwnerWithoutMfa: true });
  const locale = await getLocale();
  const t = await getT();
  const { mfa } = await searchParams;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("account.title")}</h1>

      {mfa === "required" && !staff.mfaEnrolled && <Alert tone="warning">{t("account.mfaRequiredOwner")}</Alert>}
      {mfa === "enabled" && staff.mfaEnrolled && <Alert tone="success">{t("account.mfaEnabled")}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>{t("account.profile")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-slate-500">{t("auth.email")}</dt>
            <dd className="font-medium text-slate-900">
              <bdi dir="ltr">{staff.email}</bdi>
            </dd>
            <dt className="text-slate-500">{t("account.role")}</dt>
            <dd className="font-medium text-slate-900">{t(`roles.${staff.role}`)}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("push.cardTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <PushSetup locale={locale} labels={pushLabels(t)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("account.mfa")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p
            className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ${
              staff.mfaEnrolled ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
            }`}
          >
            {staff.mfaEnrolled ? <ShieldCheck aria-hidden className="size-4" /> : <ShieldAlert aria-hidden className="size-4" />}
            {staff.mfaEnrolled ? t("account.mfaOn") : t("account.mfaOff")}
          </p>
          <p className="text-sm text-slate-600">{t("account.mfaExplain")}</p>
          {!staff.mfaEnrolled && (
            <MfaSetup
              locale={locale}
              labels={{
                start: t("account.mfaStart"),
                scan: t("account.mfaScan"),
                manual: t("account.mfaManual"),
                confirm: t("account.mfaConfirm"),
                code: t("auth.code"),
                verify: t("auth.verify"),
              }}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("account.changePassword")}</CardTitle>
        </CardHeader>
        <CardContent className="max-w-sm">
          <NewPasswordForm
            locale={locale}
            labels={{
              password: t("auth.newPassword"),
              confirm: t("auth.confirmPassword"),
              rules: t("auth.passwordRules"),
              submit: t("auth.savePassword"),
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
