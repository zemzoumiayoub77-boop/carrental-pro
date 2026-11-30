import type { Metadata } from "next";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("meta.adminTitle"),
    robots: { index: false, follow: false, nocache: true },
  };
}

export default function AdminRootLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return children;
}
