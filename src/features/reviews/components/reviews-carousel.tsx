"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Horizontal, swipeable list of review cards (CSS scroll-snap). The arrows
 * scroll one card; in Arabic the reading direction (and arrows) are mirrored.
 */
export function ReviewsCarousel({ children, labels }: { children: React.ReactNode; labels: { prev: string; next: string } }) {
  const ref = useRef<HTMLUListElement>(null);
  const scroll = (step: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const card = el.querySelector("li");
    const width = card ? card.getBoundingClientRect().width + 20 : el.clientWidth;
    const rtl = getComputedStyle(el).direction === "rtl";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: width * step * (rtl ? -1 : 1), behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <div className="relative">
      <ul
        ref={ref}
        className="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4 pb-4 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label={labels.prev}
          className="grid size-10 place-items-center rounded-full border border-slate-300 bg-white text-ink transition-colors hover:border-gold-500 hover:text-gold-700"
        >
          <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
        </button>
        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label={labels.next}
          className="grid size-10 place-items-center rounded-full border border-slate-300 bg-white text-ink transition-colors hover:border-gold-500 hover:text-gold-700"
        >
          <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
        </button>
      </div>
    </div>
  );
}
