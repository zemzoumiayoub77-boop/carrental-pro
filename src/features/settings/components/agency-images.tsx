"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Loader2 } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { compressImage } from "@/features/fleet/vehicles/components/compress-image";
import { setAgencyImageAction } from "../actions";

type Labels = { logo: string; stamp: string; change: string; none: string; failed: string; hint: string; stampHint: string };

/** Logo (public) and stamp (private) of the agency, shown on contracts and receipts. */
export function AgencyImages({
  locale,
  logoUrl,
  stampUrl,
  labels,
}: {
  locale: string;
  logoUrl: string | null;
  stampUrl: string | null;
  labels: Labels;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ImageSlot locale={locale} kind="logo" url={logoUrl} title={labels.logo} hint={labels.hint} labels={labels} />
      <ImageSlot locale={locale} kind="stamp" url={stampUrl} title={labels.stamp} hint={labels.stampHint} labels={labels} />
    </div>
  );
}

function ImageSlot({
  locale,
  kind,
  url,
  title,
  hint,
  labels,
}: {
  locale: string;
  kind: "logo" | "stamp";
  url: string | null;
  title: string;
  hint: string;
  labels: Labels;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await compressImage(file, 800, 0.9);
      const bucket = kind === "logo" ? "agency-assets" : "contract-files";
      const path = kind === "logo" ? `logo-${crypto.randomUUID()}.webp` : `agency/stamp-${crypto.randomUUID()}.webp`;
      const { error: uploadError } = await getBrowserClient()
        .storage.from(bucket)
        .upload(path, blob, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
      if (uploadError) throw uploadError;
      const result = await setAgencyImageAction(locale, kind, path);
      if (!result.ok) throw new Error(result.error);
      startTransition(() => router.refresh());
    } catch {
      setError(labels.failed);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-4 rounded-[var(--radius-card)] border border-slate-200 p-3">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] ring-1 ring-slate-200">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed / storage URL, small preview
          <img src={url} alt={title} className="max-h-full max-w-full object-contain" />
        ) : (
          <span className="px-2 text-center text-xs text-slate-400">{labels.none}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-xs text-muted">{hint}</p>
        <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500">
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ImageUp aria-hidden className="size-4" />}
          {labels.change}
          <input ref={input} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      </div>
    </div>
  );
}
