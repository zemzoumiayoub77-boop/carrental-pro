"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ImageUp, Loader2, ScanLine, TriangleAlert, X } from "lucide-react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { getBrowserClient } from "@/lib/supabase/browser";
import { compressImage } from "@/features/fleet/vehicles/components/compress-image";
import { Alert, Field, Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { applyIdScanAction, addCustomerDocumentAction } from "../document-actions";
import { nationalityName, parseMrzText, type MrzFields } from "../mrz";

export type ScannedId = {
  full_name: string;
  id_document_type: "national_id" | "passport";
  id_document_number: string;
  date_of_birth: string;
  nationality: string;
};

type Mode = { kind: "customer"; customerId: string } | { kind: "fill"; onFill: (data: ScannedId) => void };

const FIELD_NAMES = new Set(["birthDate", "expirationDate", "documentNumber", "composite", "personalNumber", "issuingState", "nationality", "sex", "optional"]);
const WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<";

/** Draws a region of the photo, upscaled and in contrast-stretched grey (what the OCR reads best). */
function prepare(img: ImageBitmap, top: number, rotate: 0 | 90 | 270) {
  const sw = img.width;
  const sh = img.height;
  const srcY = rotate === 0 ? Math.round(sh * top) : 0;
  const srcH = rotate === 0 ? sh - srcY : sh;
  const outW = rotate === 0 ? sw : srcH;
  const outH = rotate === 0 ? srcH : sw;
  const scale = Math.min(2.5, Math.max(1, 1600 / outW));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(outW * scale);
  canvas.height = Math.round(outH * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.save();
  if (rotate === 90) {
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
  } else if (rotate === 270) {
    ctx.translate(0, canvas.height);
    ctx.rotate(-Math.PI / 2);
  }
  const w = rotate === 0 ? canvas.width : canvas.height;
  const h = rotate === 0 ? canvas.height : canvas.width;
  ctx.drawImage(img, 0, srcY, sw, srcH, 0, 0, w, h);
  ctx.restore();
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  const grey = new Uint8ClampedArray(px.length / 4);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const sorted = Uint8ClampedArray.from(grey).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)];
  const hi = sorted[Math.floor(sorted.length * 0.98)];
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < grey.length; i++) {
    const v = Math.max(0, Math.min(255, (grey[i] - lo) * k));
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}

/** OCR of the MRZ, entirely in the browser: the photo is not sent anywhere for reading. */
async function readMrz(file: File, onProgress: (p: number) => void): Promise<MrzFields | null> {
  const img = await createImageBitmap(file);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1);
  await worker.setParameters({ tessedit_char_whitelist: WHITELIST, tessedit_pageseg_mode: "6" as never });
  // The MRZ is at the bottom of the card / passport page: try the bottom first, then
  // the whole photo, then the photo turned (card shot in portrait).
  const passes: [number, 0 | 90 | 270][] = [
    [0.55, 0],
    [0.35, 0],
    [0, 0],
    [0, 90],
    [0, 270],
  ];
  let best: MrzFields | null = null;
  try {
    for (let i = 0; i < passes.length; i++) {
      onProgress(i / passes.length);
      const { data } = await worker.recognize(prepare(img, ...passes[i]));
      const found = parseMrzText(data.text);
      if (found && (!best || found.invalidFields.length < best.invalidFields.length)) best = found;
      if (best?.valid || (best && best.invalidFields.length <= 1)) break;
    }
  } finally {
    await worker.terminate();
    img.close();
  }
  onProgress(1);
  return best;
}

export function IdScanner({ locale, messages, mode, compact = false }: { locale: string; messages: Partial<Messages>; mode: Mode; compact?: boolean }) {
  const t = useMemo(() => createTranslator(messages as Messages), [messages]);
  const router = useRouter();
  const [, startTransition] = useTransition();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<MrzFields | null>(null);
  const [form, setForm] = useState<ScannedId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  function reset() {
    setFile(null);
    setResult(null);
    setForm(null);
    setError(null);
    setProgress(null);
    if (camera.current) camera.current.value = "";
    if (gallery.current) gallery.current.value = "";
  }

  async function scan(f: File | undefined) {
    if (!f) return;
    reset();
    setDone(false);
    setFile(f);
    setProgress(0);
    try {
      const r = await readMrz(f, setProgress);
      if (!r) {
        setError(t("scan.notFound"));
        return;
      }
      setResult(r);
      setForm({
        full_name: r.fullName,
        id_document_type: r.documentType,
        id_document_number: r.idNumber,
        date_of_birth: r.birthDate ?? "",
        nationality: nationalityName(r.nationalityCode),
      });
    } catch (e) {
      console.error("[scan]", e);
      setError(t("scan.failed"));
    } finally {
      setProgress(null);
    }
  }

  async function apply() {
    if (!form) return;
    if (mode.kind === "fill") {
      mode.onFill(form);
      reset();
      setDone(true);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await applyIdScanAction(locale, {
        customerId: mode.customerId,
        ...form,
        id_document_number: form.id_document_number.toUpperCase().replace(/\s/g, ""),
        date_of_birth: form.date_of_birth || null,
        nationality: form.nationality || null,
      });
      if (!res.ok) throw new Error(res.error);
      // Keep the photo of the scanned side with the customer's documents.
      if (file) {
        const blob = await compressImage(file, 1800, 0.85);
        const path = `customers/${mode.customerId}/${crypto.randomUUID()}.webp`;
        const { error: upErr } = await getBrowserClient().storage.from("customer-documents").upload(path, blob, { contentType: "image/webp" });
        if (!upErr) {
          await addCustomerDocumentAction(
            locale,
            { customerId: mode.customerId, type: form.id_document_type, side: form.id_document_type === "passport" ? "front" : "back" },
            path,
          );
        }
      }
      reset();
      setDone(true);
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("scan.failed"));
    } finally {
      setSaving(false);
    }
  }

  const set = (k: keyof ScannedId) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => (f ? { ...f, [k]: e.target.value } : f));
  const expired = result?.expiryDate ? result.expiryDate < new Date().toISOString().slice(0, 10) : false;
  const busy = progress !== null;

  return (
    <div className="flex flex-col gap-3">
      {!form && (
        <div className={compact ? "flex flex-wrap items-center gap-2" : "flex flex-col gap-2"}>
          {!compact && <p className="text-sm text-slate-600">{t("scan.hint")}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-ink px-3.5 py-2 text-sm font-semibold text-white hover:bg-ink/90 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500 ${busy ? "pointer-events-none opacity-70" : ""}`}
            >
              {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ScanLine aria-hidden className="size-4" />}
              {busy ? t("scan.reading", { percent: Math.round((progress ?? 0) * 100) }) : t("scan.button")}
              <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={(e) => scan(e.target.files?.[0])} />
            </label>
            <label
              className={`inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-gold-700 hover:underline has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500 ${busy ? "pointer-events-none opacity-50" : ""}`}
            >
              <ImageUp aria-hidden className="size-4" />
              {t("scan.gallery")}
              <input ref={gallery} type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => scan(e.target.files?.[0])} />
            </label>
          </div>
        </div>
      )}

      {error && <Alert>{error}</Alert>}
      {done && !form && (
        <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700">
          <CheckCircle2 aria-hidden className="size-4" />
          {mode.kind === "fill" ? t("scan.filled") : t("scan.saved")}
        </p>
      )}

      {form && result && (
        <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
          <div className="flex items-start justify-between gap-3">
            <p
              className={`flex items-center gap-2 text-sm font-medium ${result.invalidFields.length ? "text-orange-800" : "text-emerald-700"}`}
              role="status"
            >
              {result.invalidFields.length ? <TriangleAlert aria-hidden className="size-4 shrink-0" /> : <CheckCircle2 aria-hidden className="size-4 shrink-0" />}
              {result.invalidFields.length
                ? t("scan.check", { fields: result.invalidFields.map((f) => (FIELD_NAMES.has(f) ? t(`scan.fieldNames.${f}` as never) : f)).join(", ") })
                : t("scan.valid")}
            </p>
            <button type="button" onClick={reset} className="rounded p-1 text-slate-500 hover:bg-slate-200" aria-label={t("scan.cancel")}>
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="scan_full_name" label={t("scan.fields.fullName")}>
              <Input id="scan_full_name" value={form.full_name} onChange={set("full_name")} />
            </Field>
            <Field id="scan_doc_type" label={t("scan.fields.docType")}>
              <Select id="scan_doc_type" value={form.id_document_type} onChange={set("id_document_type")}>
                <option value="national_id">{t("scan.docTypes.national_id")}</option>
                <option value="passport">{t("scan.docTypes.passport")}</option>
              </Select>
            </Field>
            <Field id="scan_doc_number" label={t("scan.fields.docNumber")}>
              <Input id="scan_doc_number" value={form.id_document_number} onChange={set("id_document_number")} dir="ltr" />
            </Field>
            <Field id="scan_dob" label={t("scan.fields.dob")}>
              <Input id="scan_dob" type="date" value={form.date_of_birth} onChange={set("date_of_birth")} dir="ltr" />
            </Field>
            <Field id="scan_nationality" label={t("scan.fields.nationality")}>
              <Input id="scan_nationality" value={form.nationality} onChange={set("nationality")} />
            </Field>
            <div className="flex flex-col justify-end gap-1 text-sm text-slate-600">
              <span>
                {t("scan.fields.sex")} : <strong className="text-slate-900">{result.sex ?? "—"}</strong>
              </span>
              <span>
                {t("scan.fields.expiry")} :{" "}
                <strong className={expired ? "text-red-700" : "text-slate-900"} dir="ltr">
                  {result.expiryDate ? result.expiryDate.split("-").reverse().join("/") : "—"}
                </strong>
                {expired && <span className="ms-1 font-semibold text-red-700">({t("scan.expired")})</span>}
              </span>
              {result.documentNumber !== result.idNumber && (
                <span>
                  {t("scan.fields.cardNumber")} : <bdi dir="ltr">{result.documentNumber}</bdi>
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={apply} disabled={saving || !form.full_name || !form.id_document_number}>
              {saving ? <Loader2 aria-hidden className="animate-spin" /> : <CheckCircle2 aria-hidden />}
              {mode.kind === "fill" ? t("scan.applyDriver") : t("scan.apply")}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset} disabled={saving}>
              {t("scan.retake")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
