import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LinkIcon } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { whatsappLink } from "@/lib/format";
import { getCompany } from "@/features/public/queries";
import { getSharedContract } from "@/features/contracts/contracts.server";
import { ContractDocument } from "@/features/contracts/components/contract-document";
import { PrintButton } from "@/features/payments/components/payment-forms";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

/** The customer's copy of the contract, reached only from the link the agency sends. Never indexed. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("contracts.publicTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function SharedContractPage(props: PageProps<"/[locale]/contract/[token]">) {
  return (
    <div className="min-h-dvh bg-mist px-3 py-6 sm:px-6 print:bg-white print:p-0">
      <Suspense fallback={<div className="mx-auto h-[60rem] max-w-[210mm] animate-pulse rounded bg-slate-100" />}>
        <SharedContract {...props} />
      </Suspense>
    </div>
  );
}

async function SharedContract({ params }: PageProps<"/[locale]/contract/[token]">) {
  const locale = await getLocale();
  const t = await getT();
  const { token } = await params;
  const [data, company] = await Promise.all([getSharedContract(token), getCompany()]);

  if (!data) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-16 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-gold-50 text-gold-700">
          <LinkIcon aria-hidden className="size-8" strokeWidth={1.5} />
        </span>
        <h1 className="text-2xl font-semibold text-ink">{t("contracts.invalidTitle")}</h1>
        <p className="text-slate-600">{t("contracts.invalidText")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={`/${locale}`} className={buttonVariants({ variant: "dark" })}>
            {t("reviews.form.backHome")}
          </Link>
          <a href={whatsappLink(company.whatsapp)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "whatsapp" })}>
            <WhatsAppIcon />
            {t("reviews.form.contactAgency")}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-[210mm] flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="text-sm text-slate-600">{t("contracts.publicLead", { company: company.name })}</p>
        <PrintButton label={t("contracts.download")} />
      </div>
      <div className="overflow-x-auto print:overflow-visible">
        <ContractDocument data={data} />
      </div>
    </div>
  );
}
