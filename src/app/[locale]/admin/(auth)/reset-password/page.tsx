import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getLocale, getT } from "@/i18n/server";
import { getSessionClaims } from "@/lib/auth/dal";
import { NewPasswordForm } from "@/features/auth/components/auth-forms";

/** Reached from a recovery or invitation link (session set by /auth/callback). */
export default async function ResetPasswordPage() {
  const t = await getT();
  return (
    <>
      <h1 className="text-xl font-bold text-slate-900">{t("auth.resetTitle")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("auth.resetSubtitle")}</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-56" />}>
          <RequireSession />
        </Suspense>
      </div>
    </>
  );
}

async function RequireSession() {
  const locale = await getLocale();
  const t = await getT();
  if (!(await getSessionClaims())) redirect(`/${locale}/admin/login?error=link_expired`);
  return (
    <NewPasswordForm
      locale={locale}
      labels={{
        password: t("auth.newPassword"),
        confirm: t("auth.confirmPassword"),
        rules: t("auth.passwordRules"),
        submit: t("auth.savePassword"),
      }}
    />
  );
}
