import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink, LogOut } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES, type CurrentStaff } from "@/lib/auth/dal";
import { signOutAction } from "@/features/auth/actions";
import { Logo } from "@/components/layout/logo";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { AdminBottomNav, AdminMobileNav, AdminSidebarNav, type AdminNavItem } from "@/components/layout/admin-nav";
import { getNavBadges } from "@/features/dashboard/alerts";

/**
 * Staff area shell. Authentication is request-time data, so the shell is
 * rendered behind a Suspense boundary (Cache Components). The guard here is
 * a convenience: each page calls requireStaff() again, and RLS protects data.
 */
export default function ProtectedLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff({ allowOwnerWithoutMfa: true });
  const locale = await getLocale();
  const t = await getT();
  const base = `/${locale}/admin`;
  const badges = await getNavBadges();

  const navItems: AdminNavItem[] = [
    { key: "dashboard", href: base, label: t("admin.nav.dashboard") },
    { key: "reservations", href: `${base}/reservations`, label: t("admin.nav.reservations") },
    { key: "calendar", href: `${base}/calendar`, label: t("admin.nav.calendar") },
    { key: "customers", href: `${base}/customers`, label: t("admin.nav.customers") },
    ...(hasRole(staff, ROLES.managers)
      ? ([{ key: "reviews", href: `${base}/reviews`, label: t("admin.nav.reviews") }] as const)
      : []),
    { key: "payments", href: `${base}/payments`, label: t("admin.nav.payments") },
    ...(hasRole(staff, ROLES.managers)
      ? ([
          { key: "expenses", href: `${base}/expenses`, label: t("admin.nav.expenses") },
          { key: "reports", href: `${base}/reports`, label: t("admin.nav.reports") },
        ] as const)
      : []),
    { key: "vehicles", href: `${base}/vehicles`, label: t("admin.nav.vehicles") },
    ...(hasRole(staff, ROLES.managers)
      ? ([
          { key: "maintenance", href: `${base}/maintenance`, label: t("admin.nav.maintenance") },
          { key: "categories", href: `${base}/categories`, label: t("admin.nav.categories") },
          { key: "locations", href: `${base}/locations`, label: t("admin.nav.locations") },
          { key: "extras", href: `${base}/extras`, label: t("admin.nav.extras") },
          { key: "pricing", href: `${base}/pricing`, label: t("admin.nav.pricing") },
          { key: "notifications", href: `${base}/notifications`, label: t("admin.nav.notifications") },
          { key: "audit", href: `${base}/audit`, label: t("admin.nav.audit") },
        ] as const)
      : []),
    ...(hasRole(staff, ROLES.owner)
      ? [
          { key: "team", href: `${base}/team`, label: t("admin.nav.team") } as const,
          { key: "settings", href: `${base}/settings`, label: t("admin.nav.settings") } as const,
        ]
      : []),
    { key: "account", href: `${base}/account`, label: t("admin.nav.account") },
  ];
  const items = navItems.map((i) =>
    i.key === "vehicles" ? { ...i, badge: badges.vehicles } : i.key === "reservations" ? { ...i, badge: badges.reservations } : i,
  );

  const userBox = (
    <UserBox
      staff={staff}
      roleLabel={t(`roles.${staff.role}`)}
      signOutLabel={t("auth.signOut")}
      locale={locale}
    />
  );

  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[16.5rem_1fr] print:block print:bg-white">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-ink lg:flex print:hidden">
        <div className="flex h-20 items-center border-b border-white/10 px-5">
          <Link href={base} aria-label="Hidaya Prestige Car">
            <Logo className="h-11" />
          </Link>
        </div>
        {/* thin dark scrollbar: the default light one looked like a stray grey bar on the black sidebar */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.18)_transparent]">
          <AdminSidebarNav items={items} />
        </nav>
        <div className="border-t border-white/10 p-3">{userBox}</div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-slate-200 bg-white/90 px-4 backdrop-blur print:hidden">
          <AdminMobileNav
            items={items}
            labels={{ open: t("common.openMenu"), close: t("common.closeMenu") }}
            footer={
              <div className="flex flex-col gap-3">
                <Link
                  href={`/${locale}`}
                  target="_blank"
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-white/70 hover:bg-white/5 hover:text-white"
                >
                  <ExternalLink aria-hidden className="size-4" />
                  {t("admin.nav.viewSite")}
                </Link>
                {userBox}
              </div>
            }
          />
          <Link href={base} className="shrink-0 lg:hidden" aria-label="Hidaya Prestige Car">
            <Logo variant="ink" className="h-7 w-auto sm:h-8" />
          </Link>
          <div className="ms-auto flex items-center gap-2">
            {/* Always visible: on phones it was hidden and staff could not change language. */}
            <LocaleSwitcher current={locale} label={t("common.language")} compact className="gap-0.5 sm:gap-1" />
            <Link
              href={`/${locale}`}
              target="_blank"
              className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 md:inline-flex"
            >
              <ExternalLink aria-hidden className="size-4" />
              {t("admin.nav.viewSite")}
            </Link>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:py-8 print:p-0">{children}</main>
        <AdminBottomNav items={items} moreLabel={t("admin.nav.more")} label={t("nav.menu")} />
      </div>
    </div>
  );
}

function UserBox({
  staff,
  roleLabel,
  signOutLabel,
  locale,
}: {
  staff: CurrentStaff;
  roleLabel: string;
  signOutLabel: string;
  locale: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full border border-gold-500/40 bg-white/5 text-sm font-semibold text-gold-400"
      >
        {staff.fullName
          .split(" ")
          .map((p) => p[0])
          .slice(0, 2)
          .join("")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{staff.fullName}</p>
        <p className="truncate text-xs text-white/50">{roleLabel}</p>
      </div>
      <form action={signOutAction}>
        <input type="hidden" name="locale" value={locale} />
        <button
          type="submit"
          className="grid size-9 place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white"
          aria-label={signOutLabel}
          title={signOutLabel}
        >
          <LogOut aria-hidden className="size-4 rtl:-scale-x-100" />
        </button>
      </form>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh bg-mist lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="hidden bg-ink lg:block" />
      <div>
        <div className="h-16 border-b border-slate-200 bg-white" />
        <div className="mx-auto max-w-6xl space-y-4 px-6 py-8">
          <div className="h-8 w-64 animate-pulse rounded bg-slate-200" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-[var(--radius-card)] bg-slate-200/70" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
