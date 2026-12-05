import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { managementMessages } from "@/features/team/messages";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { AgencyImages } from "@/features/settings/components/agency-images";
import { agencyLogoUrl } from "@/lib/storage";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";
import type { CompanySettings } from "@/types/database";

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const staff = await requireStaff();
  const locale = await getLocale();
  const t = await getT();
  if (!hasRole(staff, ROLES.owner)) return <AccessDenied />;

  const supabase = await createClient();
  const [{ data, error }, messages] = await Promise.all([
    supabase.from("company_settings").select("*").eq("id", true).single(),
    managementMessages(locale),
  ]);
  if (error) throw new Error(`settings: ${error.message}`);
  const settings = data as CompanySettings;
  const stamp = settings.stamp_path
    ? (await supabase.storage.from("contract-files").createSignedUrl(settings.stamp_path, 600)).data?.signedUrl ?? null
    : null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={t("settings.title")}
        description={t("settings.subtitle")}
        actions={
          <Link href={`/${locale}/contact`} target="_blank" className={buttonVariants({ variant: "secondary" })}>
            <ExternalLink aria-hidden />
            {t("admin.nav.viewSite")}
          </Link>
        }
      />
      <SettingsForm
        locale={locale}
        messages={messages}
        settings={settings}
        images={
          <AgencyImages
            locale={locale}
            logoUrl={settings.logo_path ? agencyLogoUrl(settings.logo_path) : null}
            stampUrl={stamp}
            labels={{
              logo: t("settings.images.logo"),
              stamp: t("settings.images.stamp"),
              change: t("settings.images.change"),
              none: t("settings.images.none"),
              failed: t("settings.images.failed"),
              hint: t("settings.images.logoHint"),
              stampHint: t("settings.images.stampHint"),
            }}
          />
        }
      />
    </div>
  );
}
