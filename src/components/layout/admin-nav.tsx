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
  Receipt,
  Settings,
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
};

function NavList({
  items,
  onNavigate,
}: {
  items: AdminNavItem[];
  onNavigate?: () => void;
}) {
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
              <span
                aria-disabled="true"
                className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-white/35"
              >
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
              {item.label}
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
        className="grid size-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
        aria-label={labels.open}
        aria-expanded={open}
      >
        <Menu aria-hidden className="size-5" />
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={labels.open}
          >
            <button
              type="button"
              className="absolute inset-0 bg-slate-950/40"
              aria-label={labels.close}
              onClick={() => setOpen(false)}
            />
            <div className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-ink shadow-xl">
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
              <nav
                className={cn("flex-1 overflow-y-auto px-3 pb-3", darkScroll)}
              >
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
