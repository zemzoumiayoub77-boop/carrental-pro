import { Suspense } from "react";
import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { safeAdminPath } from "@/lib/auth/redirect";
import { LoginForm } from "@/features/auth/components/auth-forms";

export default async function LoginPage({ searchParams }: PageProps<"/[locale]/admin/login">) {
  const locale = await getLocale();
  const t = await getT();
  return (
    <>
      <h1 className="text-xl font-bold text-slate-900">{t("auth.loginTitle")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("auth.loginSubtitle")}</p>
      <div className="mt-6">
        {/* searchParams are request data: resolved behind a Suspense boundary */}
        <Suspense fallback={<div className="h-56" />}>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-5 text-center text-sm">
        <Link href={`/${locale}/admin/forgot-password`} className="text-gold-700 hover:underline">
          {t("auth.forgot")}
        </Link>
      </p>
    </>
  );
}

async function LoginFormWithParams({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/admin/login">["searchParams"];
}) {
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeAdminPath(params.next, locale) : undefined;
  const error =
    params.error === "link_expired"
      ? t("auth.linkExpired")
      : params.error === "not_staff"
        ? t("auth.notStaff")
        : undefined;

  return (
    <LoginForm
      locale={locale}
      next={next}
      initialError={error}
      turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
      labels={{
        captchaUnavailable: t("captcha.unavailable"),
        email: t("auth.email"),
        password: t("auth.password"),
        submit: t("auth.signIn"),
        pending: t("auth.signingIn"),
      }}
    />
  );
}
