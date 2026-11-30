"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  Car,
  ClipboardList,
  LayoutDashboard,
  LayoutGrid,
  MapPin,
  PackagePlus,
  Menu,
  Settings,
  Tags,
  UserRound,
  Users,
  UsersRound,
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
  customers: Users,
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

function NavList({ items, onNavigate }: { items: AdminNavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = icons[item.key];
        const active =
          item.key === "dashboard" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        if (item.phaseLabel) {
          return (
            <li key={item.key}>
              <span
                aria-disabled="true"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400"
              >
                <Icon aria-hidden className="size-4.5 shrink-0" />
                <span className="flex-1">{item.label}</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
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
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                active && "bg-brand-50 text-brand-800 hover:bg-brand-50",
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

/** Mobile: top-bar button opening a drawer from the start edge (mirrors in RTL). */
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
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/40"
            aria-label={labels.close}
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100"
                aria-label={labels.close}
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3">
              <NavList items={items} onNavigate={() => setOpen(false)} />
            </nav>
            <div className="border-t border-slate-200 p-3">{footer}</div>
          </div>
        </div>
      )}
    </>
  );
}
