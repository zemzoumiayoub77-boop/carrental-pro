import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { isSupabaseConfigured } from "@/lib/env";
import { Logo } from "@/components/layout/logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { Alert } from "@/components/ui/form";

export default async function AuthLayout({ children }: LayoutProps<"/[locale]/admin">) {
  const locale = await getLocale();
  const t = await getT();
  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-6">
        <Link
          href={`/${locale}`}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {t("common.backToSite")}
        </Link>
        <LocaleSwitcher current={locale} label={t("common.language")} />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        {!isSupabaseConfigured() && (
          <Alert tone="warning" className="mb-4">
            {t("errors.notConfigured")}
          </Alert>
        )}
        <div className="rounded-[var(--radius-dialog)] border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
