"use client";

import { Suspense, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type PublicNavItem = { href: string; label: string };

/** Home matches exactly; other sections also match their sub-pages (/fleet/xyz). */
function isActive(pathname: string, href: string, home: string) {
  return href === home ? pathname === home : pathname === href || pathname.startsWith(`${href}/`);
}

type DesktopProps = { items: PublicNavItem[]; home: string; label: string };

/**
 * The current URL is request-time data on dynamic pages (Cache Components):
 * read it inside Suspense; the prerendered fallback simply has no active item.
 */
export function DesktopNav(props: DesktopProps) {
  return (
    <Suspense fallback={<DesktopLinks {...props} pathname="" />}>
      <DesktopWithPath {...props} />
    </Suspense>
  );
}

function DesktopWithPath(props: DesktopProps) {
  return <DesktopLinks {...props} pathname={usePathname()} />;
}

/** Desktop links with an animated gold underline on hover and on the current page. */
function DesktopLinks({ items, home, label, pathname }: DesktopProps & { pathname: string }) {
  return (
    <nav aria-label={label} className="hidden items-center gap-8 text-sm font-medium lg:flex">
      {items.map((item) => {
        const active = isActive(pathname, item.href, home);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative py-1 transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-center after:bg-gold-400 after:transition-transform after:duration-300 after:ease-[var(--ease-premium)]",
              active ? "text-gold-400 after:scale-x-100" : "text-white/80 after:scale-x-0 hover:text-gold-400 hover:after:scale-x-100",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Mobile menu. A native <details> (works without JavaScript); with JavaScript
 * it also closes on navigation, on Escape and on a tap outside — before, it
 * stayed open over the new page because the layout persists between pages.
 */
type MobileProps = {
  items: PublicNavItem[];
  home: string;
  labels: { open: string; menu: string };
  children: React.ReactNode;
};

export function MobileMenu(props: MobileProps) {
  return (
    <Suspense fallback={<MobileDisclosure {...props} pathname="" />}>
      <MobileWithPath {...props} />
    </Suspense>
  );
}

function MobileWithPath(props: MobileProps) {
  return <MobileDisclosure {...props} pathname={usePathname()} />;
}

function MobileDisclosure({ items, home, labels, children, pathname }: MobileProps & { pathname: string }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const close = () => {
      if (ref.current) ref.current.open = false;
    };
    const onPointer = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        close();
        ref.current?.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="group relative lg:hidden">
      <summary
        className="grid size-10 cursor-pointer list-none place-items-center rounded-md text-white transition-colors hover:bg-white/10 [&::-webkit-details-marker]:hidden"
        aria-label={labels.open}
      >
        <Menu aria-hidden className="size-5 group-open:hidden" />
        <X aria-hidden className="hidden size-5 group-open:block" />
      </summary>
      <div className="animate-pop absolute end-0 top-12 w-72 max-w-[calc(100vw-2rem)] rounded-[var(--radius-card)] border border-white/10 bg-ink p-2 shadow-[var(--shadow-raised)]">
        <nav aria-label={labels.menu} className="animate-stagger flex flex-col">
          {items.map((item, i) => {
            const active = isActive(pathname, item.href, home);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                style={{ "--i": i } as React.CSSProperties}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2.5 font-medium transition-colors hover:bg-white/5 hover:text-gold-400",
                  active ? "bg-white/[0.06] text-gold-400" : "text-white/90",
                )}
              >
                {item.label}
                {active && <span aria-hidden className="size-1.5 rounded-full bg-gold-400" />}
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
    </details>
  );
}
