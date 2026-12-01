"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CarFront, ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { vehicleImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

/** True for the current photo and the ones just before/after it (wrapping around). */
export function isNear(i: number, current: number, total: number) {
  const d = Math.abs(i - current);
  return d <= 1 || d === total - 1;
}

export type GalleryLabels = {
  /** e.g. "Photo {index} of {total}" */
  photo: string;
  previous: string;
  next: string;
  enlarge: string;
  close: string;
};

/**
 * Vehicle photo gallery: main photo with previous/next arrows, thumbnails,
 * keyboard (← →), swipe on touch screens and a full-screen view (native
 * <dialog>, so Esc and focus handling come from the browser).
 * Works without JavaScript: the first photo is shown.
 */
export function Gallery({ images, alt, labels }: { images: string[]; alt: string; labels: GalleryLabels }) {
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const thumbs = useRef<HTMLUListElement>(null);
  const total = images.length;
  const label = (i: number) => labels.photo.replace("{index}", String(i + 1)).replace("{total}", String(total));

  const go = (delta: number) => setIndex((i) => (i + delta + total) % total);

  // Keep the active thumbnail visible in the strip
  useEffect(() => {
    thumbs.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [index]);

  if (total === 0) {
    return (
      <div className="grid aspect-[16/10] place-items-center rounded-[var(--radius-card)] bg-linear-to-b from-slate-100 to-slate-200 text-slate-300">
        <CarFront aria-hidden className="size-24" strokeWidth={1} />
      </div>
    );
  }

  // In Arabic the page is mirrored: "previous" sits on the right, so the arrow keys follow the layout.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (total < 2) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    if (e.key === "ArrowRight") go(rtl ? -1 : 1);
    else if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
    else return;
    e.preventDefault();
  };
  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null || total < 2) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 40) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    go((dx < 0) !== rtl ? 1 : -1);
  };

  const arrows = (big = false) =>
    total > 1 && (
      <>
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label={labels.previous}
          className={cn(
            "absolute start-3 top-1/2 grid -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[var(--shadow-card)] backdrop-blur transition hover:bg-gold-500",
            big ? "size-12" : "size-10 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100",
          )}
        >
          <ChevronLeft aria-hidden className="size-5 rtl:-scale-x-100" />
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label={labels.next}
          className={cn(
            "absolute end-3 top-1/2 grid -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[var(--shadow-card)] backdrop-blur transition hover:bg-gold-500",
            big ? "size-12" : "size-10 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100",
          )}
        >
          <ChevronRight aria-hidden className="size-5 rtl:-scale-x-100" />
        </button>
      </>
    );

  return (
    <div className="flex flex-col gap-3" onKeyDown={onKeyDown}>
      <div
        className="group relative aspect-[16/10] overflow-hidden rounded-[var(--radius-card)] bg-slate-100"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        role="region"
        aria-roledescription="carousel"
        aria-label={alt}
      >
        {images.map((path, i) =>
          // Only the current photo and its neighbours are rendered: no download of the whole set on mobile data.
          !isNear(i, index, total) ? null : (
          <Image
            key={`${i}:${path}`}
            src={vehicleImageUrl(path)}
            alt={`${alt} — ${label(i)}`}
            fill
            priority={i === 0}
            loading={i === 0 ? undefined : "lazy"}
            sizes="(min-width: 1024px) 700px, 100vw"
            aria-hidden={i !== index}
            className={cn(
              "object-cover transition-[opacity,transform] duration-700 ease-[var(--ease-premium)]",
              i === index ? "opacity-100" : "pointer-events-none scale-[1.02] opacity-0",
            )}
          />
          ),
        )}
        {arrows()}
        <button
          type="button"
          onClick={() => dialogRef.current?.showModal()}
          aria-label={labels.enlarge}
          className="absolute end-3 top-3 grid size-10 place-items-center rounded-full bg-ink/70 text-white backdrop-blur transition hover:bg-ink"
        >
          <Expand aria-hidden className="size-4" />
        </button>
        {total > 1 && (
          <span aria-live="polite" className="absolute bottom-3 start-3 rounded-full bg-ink/70 px-3 py-1 text-xs font-medium text-white tabular backdrop-blur">
            {index + 1} / {total}
          </span>
        )}
      </div>

      {total > 1 && (
        <ul ref={thumbs} className="flex gap-2 overflow-x-auto pb-1">
          {images.map((path, i) => (
            <li key={`${i}:${path}`} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={label(i)}
                aria-current={i === index}
                className={cn(
                  "relative block h-16 w-24 overflow-hidden rounded-lg ring-2 ring-offset-2 transition",
                  i === index ? "ring-gold-500" : "opacity-70 ring-transparent hover:opacity-100",
                )}
              >
                <Image src={vehicleImageUrl(path)} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-label={alt}
        onKeyDown={onKeyDown}
        onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-ink/95"
      >
        <div className="relative flex h-full items-center justify-center p-4 sm:p-10" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="relative h-full w-full max-w-6xl">
            <Image
              src={vehicleImageUrl(images[index])}
              alt={`${alt} — ${label(index)}`}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>
          {arrows(true)}
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={labels.close}
            className="absolute end-4 top-4 grid size-12 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X aria-hidden className="size-6" />
          </button>
          <p className="absolute bottom-4 start-1/2 -translate-x-1/2 text-sm text-white/80 tabular rtl:translate-x-1/2">
            {label(index)}
          </p>
        </div>
      </dialog>
    </div>
  );
}
