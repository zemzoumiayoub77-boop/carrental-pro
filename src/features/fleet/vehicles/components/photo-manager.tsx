"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImageOff, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { getBrowserClient } from "@/lib/supabase/browser";
import { VEHICLE_IMAGES_BUCKET, vehicleImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { compressImage } from "./compress-image";
import { registerVehicleImageAction, vehicleImageAction } from "../actions";

type Photo = { id: string; storage_path: string; is_cover: boolean };

export type PhotoLabels = {
  hint: string;
  add: string;
  uploading: string;
  cover: string;
  makeCover: string;
  moveEarlier: string;
  moveLater: string;
  delete: string;
  deleteConfirm: string;
  empty: string;
  notImage: string;
  failed: string;
};

export function PhotoManager({
  locale,
  vehicleId,
  vehicleName,
  photos,
  labels,
  readOnly = false,
}: {
  locale: string;
  vehicleId: string;
  vehicleName: string;
  photos: Photo[];
  labels: PhotoLabels;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files);
    setProgress({ done: 0, total: list.length });
    const supabase = getBrowserClient();

    for (const [i, file] of list.entries()) {
      try {
        const blob = await compressImage(file);
        const path = `vehicles/${vehicleId}/${crypto.randomUUID()}.webp`;
        const { error: uploadError } = await supabase.storage
          .from(VEHICLE_IMAGES_BUCKET)
          .upload(path, blob, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
        if (uploadError) throw uploadError;
        const result = await registerVehicleImageAction(locale, vehicleId, path);
        if (!result.ok) throw new Error(result.error);
      } catch (e) {
        setError(e instanceof Error && e.message === "not_image" ? labels.notImage : labels.failed);
      }
      setProgress({ done: i + 1, total: list.length });
    }

    setProgress(null);
    if (input.current) input.current.value = "";
    startTransition(() => router.refresh());
  }

  async function run(id: string, op: () => Promise<{ ok: boolean; error?: string }>) {
    setBusyId(id);
    setError(null);
    const result = await op();
    if (!result.ok) setError(result.error ?? labels.failed);
    setBusyId(null);
    startTransition(() => router.refresh());
  }

  function move(index: number, delta: -1 | 1) {
    const ids = photos.map((p) => p.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void run(photos[index].id, () => vehicleImageAction(locale, { op: "reorder", vehicleId, imageIds: ids }));
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-slate-600">{labels.hint}</p>
      {error && <Alert>{error}</Alert>}

      {photos.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[var(--radius-control)] border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-600">
          <ImageOff aria-hidden className="size-5 shrink-0 text-slate-400" />
          {labels.empty}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className={cn(
                "overflow-hidden rounded-[var(--radius-control)] border bg-white",
                photo.is_cover ? "border-accent-400 ring-2 ring-accent-200" : "border-slate-200",
              )}
            >
              <div className="relative aspect-[4/3] bg-slate-100">
                <Image
                  src={vehicleImageUrl(photo.storage_path)}
                  alt={`${vehicleName} — ${index + 1}`}
                  fill
                  sizes="(min-width: 1024px) 220px, 45vw"
                  className="object-cover"
                />
                {photo.is_cover && (
                  <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-full bg-accent-500 px-2 py-0.5 text-xs font-semibold text-white">
                    <Star aria-hidden className="size-3 fill-current" />
                    {labels.cover}
                  </span>
                )}
                {busyId === photo.id && (
                  <span className="absolute inset-0 grid place-items-center bg-white/60">
                    <Loader2 aria-hidden className="size-6 animate-spin text-slate-600" />
                  </span>
                )}
              </div>
              {!readOnly && (
                <div className="flex items-center justify-between gap-1 p-1.5">
                  <div className="flex">
                    <IconButton label={labels.moveEarlier} disabled={index === 0 || !!busyId} onClick={() => move(index, -1)}>
                      <ArrowLeft className="rtl:-scale-x-100" />
                    </IconButton>
                    <IconButton
                      label={labels.moveLater}
                      disabled={index === photos.length - 1 || !!busyId}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowRight className="rtl:-scale-x-100" />
                    </IconButton>
                  </div>
                  <div className="flex">
                    {!photo.is_cover && (
                      <IconButton
                        label={labels.makeCover}
                        disabled={!!busyId}
                        onClick={() => run(photo.id, () => vehicleImageAction(locale, { op: "cover", imageId: photo.id }))}
                      >
                        <Star />
                      </IconButton>
                    )}
                    <IconButton
                      label={labels.delete}
                      disabled={!!busyId}
                      danger
                      onClick={() => {
                        if (window.confirm(labels.deleteConfirm)) {
                          void run(photo.id, () => vehicleImageAction(locale, { op: "delete", imageId: photo.id }));
                        }
                      }}
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <div>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => upload(e.target.files)}
            disabled={!!progress}
          />
          <Button variant="secondary" onClick={() => input.current?.click()} disabled={!!progress} aria-live="polite">
            {progress ? <Loader2 aria-hidden className="animate-spin" /> : <ImagePlus aria-hidden />}
            {progress
              ? labels.uploading.replace("{done}", String(progress.done)).replace("{total}", String(progress.total))
              : labels.add}
          </Button>
        </div>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn("size-9", danger && "text-red-600 hover:bg-red-50")}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </Button>
  );
}
