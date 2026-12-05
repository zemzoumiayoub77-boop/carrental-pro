import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { requireStaff } from "@/lib/auth/dal";
import { getContract } from "@/features/contracts/queries";
import { ContractDocument } from "@/features/contracts/components/contract-document";
import { PrintButton } from "@/features/payments/components/payment-forms";
import { PageSkeleton } from "@/components/shared/access-denied";

export default function ContractPrintPage(props: PageProps<"/[locale]/admin/contracts/[id]/print">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ContractPrint {...props} />
    </Suspense>
  );
}

async function ContractPrint({ params }: PageProps<"/[locale]/admin/contracts/[id]/print">) {
  await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  const { id } = await params;
  const data = await getContract(id);
  if (!data) notFound();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/${locale}/admin/contracts/${id}`} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-ink">
          <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
          {t("contracts.backToEdit")}
        </Link>
        <div className="flex items-center gap-3">
          <p className="hidden text-xs text-muted sm:block">{t("contracts.printHint")}</p>
          <PrintButton label={t("contracts.print")} />
        </div>
      </div>
      <div className="-mx-4 overflow-x-auto sm:mx-0 print:mx-0 print:overflow-visible">
        <ContractDocument data={data} />
      </div>
    </div>
  );
}
