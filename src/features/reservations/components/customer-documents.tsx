"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { compressImage } from "@/features/fleet/vehicles/components/compress-image";
import { Alert } from "@/components/ui/form";
import { addCustomerDocumentAction, deleteCustomerDocumentAction } from "../document-actions";

type Slot = { type: string; side: "front" | "back"; label: string; doc: { id: string; url: string | null } | null };
type Labels = { hint: string; take: string; replace: string; remove: string; removeConfirm: string; failed: string; open: string };

/** ID card and driving licence photos (front / back), taken with the phone camera. Private. */
export function CustomerDocuments({
  locale,
  customerId,
  slots,
  canDelete,
  labels,
}: {
  locale: string;
  customerId: string;
  slots: Slot[];
  canDelete: boolean;
  labels: Labels;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="flex gap-2 text-sm text-slate-600">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        {labels.hint}
      </p>
      <ul className="grid grid-cols-2 gap-3">
        {slots.map((s) => (
          <DocumentSlot key={`${s.type}-${s.side}`} locale={locale} customerId={customerId} slot={s} canDelete={canDelete} labels={labels} onError={setError} />
        ))}
      </ul>
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

function DocumentSlot({
  locale,
  customerId,
  slot,
  canDelete,
  labels,
  onError,
}: {
  locale: string;
  customerId: string;
  slot: Slot;
  canDelete: boolean;
  labels: Labels;
  onError: (e: string | null) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    onError(null);
    try {
      const blob = await compressImage(file, 1800, 0.85);
      const path = `customers/${customerId}/${crypto.randomUUID()}.webp`;
      const { error } = await getBrowserClient().storage.from("customer-documents").upload(path, blob, { contentType: "image/webp" });
      if (error) throw error;
      const res = await addCustomerDocumentAction(locale, { customerId, type: slot.type, side: slot.side }, path);
      if (!res.ok) throw new Error(res.error);
      startTransition(() => router.refresh());
    } catch (e) {
      onError(e instanceof Error && e.message ? e.message : labels.failed);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    if (!slot.doc || !window.confirm(labels.removeConfirm)) return;
    setBusy(true);
    const res = await deleteCustomerDocumentAction(locale, slot.doc.id);
    setBusy(false);
    if (!res.ok) onError(res.error ?? labels.failed);
    else startTransition(() => router.refresh());
  }

  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <p className="truncate text-xs font-semibold text-slate-700">{slot.label}</p>
      <div className="relative aspect-[1.58] overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
        {slot.doc?.url ? (
          <a href={slot.doc.url} target="_blank" rel="noopener noreferrer" aria-label={`${labels.open} — ${slot.label}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 5-minute signed URL of a private document */}
            <img src={slot.doc.url} alt={slot.label} className="size-full object-cover" />
          </a>
        ) : (
          <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:border-gold-500 hover:bg-gold-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500">
            {busy ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Camera aria-hidden className="size-5" />}
            {labels.take}
            <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
          </label>
        )}
        {busy && slot.doc && (
          <span className="absolute inset-0 grid place-items-center bg-white/60">
            <Loader2 aria-hidden className="size-5 animate-spin" />
          </span>
        )}
      </div>
      {slot.doc && (
        <div className="flex items-center gap-2">
          <label className="cursor-pointer text-xs font-medium text-gold-700 hover:underline has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500">
            {labels.replace}
            <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          {canDelete && (
            <button type="button" onClick={remove} disabled={busy} className="ms-auto text-slate-500 hover:text-red-600" aria-label={`${labels.remove} — ${slot.label}`}>
              <Trash2 aria-hidden className="size-4" />
            </button>
          )}
        </div>
      )}
    </li>
  );
}
