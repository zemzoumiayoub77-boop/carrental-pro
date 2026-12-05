"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Car,
  ChartColumn,
  ClipboardList,
  History,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  MapPin,
  PackagePlus,
  Menu,
  MoreHorizontal,
  Receipt,
  Settings,
  Star,
  Tags,
  UserRound,
  Users,
  UsersRound,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const icons = {
  dashboard: LayoutDashboard,
  reservations: ClipboardList,
  calendar: CalendarDays,
  vehicles: Car,
  categories: LayoutGrid,
  locations: MapPin,
  extras: PackagePlus,
  maintenance: Wrench,
  customers: Users,
  payments: Wallet,
  expenses: Receipt,
  reports: ChartColumn,
  reviews: Star,
  audit: History,
  notifications: Mail,
  pricing: Tags,
  team: UsersRound,
  settings: Settings,
  account: UserRound,
} as const;

export type AdminNavItem = {
  key: keyof typeof icons;
  href: string;
  label: string;
  /** Not built yet: shown greyed with the roadmap phase. */
  phaseLabel?: string;
  /** Things to handle (pending requests, overdue papers…). */
  badge?: number;
};

const OPEN_EVENT = "admin-nav:open";

function Badge({ count, className }: { count: number; className?: string }) {
  return (
    <span className={cn("grid min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-5 text-white tabular", className)}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

function NavList({ items, onNavigate }: { items: AdminNavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = icons[item.key];
        const active =
          item.key === "dashboard"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        if (item.phaseLabel) {
          return (
            <li key={item.key}>
              <span aria-disabled="true" className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-white/35">
                <Icon aria-hidden className="size-4.5 shrink-0" />
                <span className="flex-1">{item.label}</span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-white/40">
                  {item.phaseLabel}
                </span>
              </span>
            </li>
          );
        }
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white",
                active &&
                  "bg-white/[0.07] text-gold-400 before:absolute before:inset-y-1.5 before:start-0 before:w-0.5 before:rounded-full before:bg-gold-500 hover:text-gold-300",
              )}
            >
              <Icon aria-hidden className="size-4.5 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {!!item.badge && <Badge count={item.badge} />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AdminSidebarNav({ items }: { items: AdminNavItem[] }) {
  return <NavList items={items} />;
}

/** Thin, dark scrollbar for the black drawer (the default light one looked broken). */
const darkScroll = "[scrollbar-width:thin] [scrollbar-color:rgb(255_255_255/0.18)_transparent]";

/**
 * Mobile: top-bar button opening a drawer from the start edge (mirrors in RTL).
 * The drawer is portalled to <body>: the top bar uses backdrop-blur, which
 * makes it the containing block of `position: fixed` children — rendered
 * inside it, the drawer was clipped to the 64px bar and the menu was invisible.
 */
export function AdminMobileNav({
  items,
  labels,
  footer,
}: {
  items: AdminNavItem[];
  labels: { open: string; close: string };
  footer: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pending = items.reduce((sum, i) => sum + (i.badge ?? 0), 0);

  // The bottom bar "More" button opens this drawer.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // Close on Escape and lock page scroll while open (links close it on click).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative grid size-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
        aria-label={labels.open}
        aria-expanded={open}
      >
        <Menu aria-hidden className="size-5" />
        {pending > 0 && <span aria-hidden className="absolute end-1.5 top-1.5 size-2.5 rounded-full bg-red-600 ring-2 ring-white" />}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={labels.open}>
            <button
              type="button"
              className="animate-fade absolute inset-0 bg-slate-950/40"
              aria-label={labels.close}
              onClick={() => setOpen(false)}
            />
            <div className="animate-drawer absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-ink shadow-xl">
              <div className="flex justify-end p-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid size-10 place-items-center rounded-lg text-white/80 hover:bg-white/10"
                  aria-label={labels.close}
                >
                  <X aria-hidden className="size-5" />
                </button>
              </div>
              <nav className={cn("flex-1 overflow-y-auto px-3 pb-3", darkScroll)}>
                <NavList items={items} onNavigate={() => setOpen(false)} />
              </nav>
              <div className="border-t border-white/10 p-3">{footer}</div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

const BOTTOM_KEYS = ["dashboard", "reservations", "vehicles", "customers"] as const;

/** Phone: fixed bottom tab bar (thumb reach). "More" opens the full menu drawer. */
export function AdminBottomNav({ items, moreLabel, label }: { items: AdminNavItem[]; moreLabel: string; label: string }) {
  const pathname = usePathname();
  const tabs = BOTTOM_KEYS.map((k) => items.find((i) => i.key === k)).filter((i): i is AdminNavItem => !!i);
  const otherBadges = items.filter((i) => !tabs.includes(i)).reduce((sum, i) => sum + (i.badge ?? 0), 0);
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden print:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {tabs.map((item) => {
          const Icon = icons[item.key];
          const active = item.key === "dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 transition-colors",
                  active ? "text-ink" : "hover:text-slate-800",
                )}
              >
                {active && <span aria-hidden className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-gold-500" />}
                <span className="relative">
                  <Icon aria-hidden className={cn("size-5", active && "text-gold-600")} />
                  {!!item.badge && <Badge count={item.badge} className="absolute -end-3 -top-2 min-w-4 px-1 text-[10px] leading-4" />}
                </span>
                <span className="max-w-full truncate px-1">{item.label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
            className="relative flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
          >
            <span className="relative">
              <MoreHorizontal aria-hidden className="size-5" />
              {otherBadges > 0 && <span aria-hidden className="absolute -end-1 -top-0.5 size-2 rounded-full bg-red-600" />}
            </span>
            {moreLabel}
          </button>
        </li>
      </ul>
    </nav>
  );
}
