import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { getCurrentStaff, getSessionClaims } from "@/lib/auth/dal";
import { safeAdminPath } from "@/lib/auth/redirect";
import { MfaChallengeForm } from "@/features/auth/components/auth-forms";

export default async function MfaPage({ searchParams }: PageProps<"/[locale]/admin/mfa">) {
  const t = await getT();
  return (
    <>
      <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
        <ShieldCheck aria-hidden className="size-5" />
      </span>
      <h1 className="mt-4 text-xl font-bold text-slate-900">{t("auth.mfaTitle")}</h1>
      <p className="mt-1 text-sm text-slate-600">{t("auth.mfaSubtitle")}</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-40" />}>
          <Challenge searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function Challenge({ searchParams }: { searchParams: PageProps<"/[locale]/admin/mfa">["searchParams"] }) {
  const locale = await getLocale();
  const t = await getT();
  if (!(await getSessionClaims())) redirect(`/${locale}/admin/login`);
  const staff = await getCurrentStaff();
  if (staff && (!staff.mfaEnrolled || staff.aal === "aal2")) redirect(`/${locale}/admin`);

  const { next } = await searchParams;
  return (
    <MfaChallengeForm
      locale={locale}
      next={typeof next === "string" ? safeAdminPath(next, locale) : undefined}
      labels={{ code: t("auth.code"), submit: t("auth.verify") }}
    />
  );
}
