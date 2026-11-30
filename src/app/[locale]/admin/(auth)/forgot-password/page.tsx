import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { ForgotPasswordForm } from "@/features/auth/components/auth-forms";

export default async function ForgotPasswordPage() {
  const locale = await getLocale();
  const t = await getT();
  return (
    <>
      <h1 className="text-xl font-bold text-slate-900">{t("auth.forgotTitle")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("auth.forgotSubtitle")}</p>
      <div className="mt-6">
        <ForgotPasswordForm locale={locale} labels={{ email: t("auth.email"), submit: t("auth.sendLink") }} />
      </div>
      <p className="mt-5 text-center text-sm">
        <Link href={`/${locale}/admin/login`} className="text-brand-700 hover:underline">
          {t("auth.backToLogin")}
        </Link>
      </p>
    </>
  );
}
