import Link from "next/link";
import { getLocale, getT } from "@/i18n/server";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const locale = await getLocale();
  const t = await getT();
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-md text-center">
        <p className="text-6xl font-bold text-brand-600 tabular">404</p>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">{t("notFound.title")}</h1>
        <p className="mt-2 text-slate-600">{t("notFound.text")}</p>
        <Link href={`/${locale}`} className={buttonVariants({ className: "mt-6" })}>
          {t("notFound.back")}
        </Link>
      </div>
    </main>
  );
}
