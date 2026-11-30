"use client";

import { useState } from "react";
import Image from "next/image";
import { CarFront } from "lucide-react";
import { vehicleImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

/** Main photo + thumbnails. Works without JS (first photo shown). */
export function Gallery({
  images,
  alt,
  photoLabel,
}: {
  images: string[];
  alt: string;
  /** e.g. "Photo {index} of {total}" */
  photoLabel: string;
}) {
  const [index, setIndex] = useState(0);
  const label = (i: number) => photoLabel.replace("{index}", String(i + 1)).replace("{total}", String(images.length));

  if (images.length === 0) {
    return (
      <div className="grid aspect-[16/10] place-items-center rounded-[var(--radius-card)] bg-slate-100 text-slate-300">
        <CarFront aria-hidden className="size-24" strokeWidth={1} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[var(--radius-card)] bg-slate-100">
        <Image
          src={vehicleImageUrl(images[index])}
          alt={`${alt} — ${label(index)}`}
          fill
          priority
          sizes="(min-width: 1024px) 700px, 100vw"
          className="object-cover"
        />
      </div>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {images.map((path, i) => (
            <li key={path} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={label(i)}
                aria-current={i === index}
                className={cn(
                  "relative block h-16 w-24 overflow-hidden rounded-lg ring-2 ring-transparent transition",
                  i === index ? "ring-brand-500" : "opacity-75 hover:opacity-100",
                )}
              >
                <Image src={vehicleImageUrl(path)} alt="" fill sizes="96px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
