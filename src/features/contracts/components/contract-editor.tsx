"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Copy, Eraser, Link2, Loader2, Lock, PenLine, Trash2 } from "lucide-react";
import { createTranslator, type Messages } from "@/i18n/translator";
import { initialActionState, type ActionState } from "@/lib/form";
import { whatsappLink } from "@/lib/format";
import { getBrowserClient } from "@/lib/supabase/browser";
import { compressImage } from "@/features/fleet/vehicles/components/compress-image";
import { Alert, Field, Input, Textarea } from "@/components/ui/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WhatsAppIcon } from "@/components/shared/brand-icons";
import type { ContractDamage, SecondDriver } from "@/types/database";
import {
  addContractPhotoAction,
  removeContractPhotoAction,
  saveContractAction,
  shareContractAction,
  signContractAction,
} from "../actions";
import { DAMAGE_ZONES, MAX_CONTRACT_PHOTOS, type DamageZone } from "../zones";
import { CarDiagram, FuelGauge } from "./car-diagram";
import { IdScanner, type ScannedId } from "@/features/reservations/components/id-scanner";

type Common = { locale: string; messages: Partial<Messages>; contractId: string };
const useT = (messages: Partial<Messages>) => useMemo(() => createTranslator(messages as Messages), [messages]);

function useZoneLabels(t: ReturnType<typeof useT>) {
  return useMemo(
    () => Object.fromEntries([...DAMAGE_ZONES.map((z) => [z, t(`contracts.zones.${z}`)]), ["diagram", t("contracts.zones.diagram")]]),
    [t],
  );
}

// --- Departure / damages / second driver / return ------------------------------

export function ContractForm({
  locale,
  messages,
  contractId,
  signed,
  initial,
}: Common & {
  signed: boolean;
  initial: {
    mileage_out: number | null;
    fuel_out: number | null;
    mileage_in: number | null;
    fuel_in: number | null;
    notes: string | null;
    damages: ContractDamage[];
    second_driver: SecondDriver;
  };
}) {
  const t = useT(messages);
  const labels = useZoneLabels(t);
  const [state, action] = useActionState<ActionState, FormData>(saveContractAction, initialActionState);
  const [damages, setDamages] = useState<ContractDamage[]>(initial.damages);
  const [fuelOut, setFuelOut] = useState(initial.fuel_out ?? 8);
  const [fuelIn, setFuelIn] = useState<number | null>(initial.fuel_in);
  const v = (name: string, fallback: string | number | null | undefined) => state.values?.[name] ?? (fallback == null ? "" : String(fallback));
  const err = (name: string) => state.fieldErrors?.[name];

  const toggle = (zone: DamageZone) =>
    setDamages((list) => (list.some((d) => d.zone === zone) ? list.filter((d) => d.zone !== zone) : [...list, { zone }]));

  const d2 = initial.second_driver;
  // Scanned ID of the second driver → form fields (saved with "Enregistrer").
  const fillDriver = (d: ScannedId) => {
    for (const [id, value] of [
      ["driver_full_name", d.full_name],
      ["driver_id_number", d.id_document_number],
    ]) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el && value) el.value = value;
    }
  };
  return (
    <form action={action} className="@container flex flex-col gap-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="contract_id" value={contractId} />
      <input type="hidden" name="damages" value={JSON.stringify(damages)} />
      <input type="hidden" name="fuel_out" value={fuelOut} />
      <input type="hidden" name="fuel_in" value={fuelIn ?? ""} />

      {signed && (
        <Alert tone="info">
          <span className="flex gap-2">
            <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("contracts.lockedHint")}
          </span>
        </Alert>
      )}

      <fieldset disabled={signed} className="contents">
        <Card>
          <CardHeader>
            <CardTitle>{t("contracts.sections.departure")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 @xl:grid-cols-2">
            <Field id="mileage_out" label={t("contracts.fields.mileageOut")} error={err("mileage_out")}>
              <Input id="mileage_out" name="mileage_out" inputMode="numeric" defaultValue={v("mileage_out", initial.mileage_out)} dir="ltr" />
            </Field>
            <FuelPicker id="fuel_out" label={t("contracts.fields.fuelOut")} value={fuelOut} onChange={(n) => setFuelOut(n ?? 0)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("contracts.sections.damages")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 @xl:grid-cols-[minmax(0,14rem)_1fr]">
            <div className="mx-auto w-full max-w-[15rem]">
              <CarDiagram
                marked={damages.map((d) => d.zone)}
                labels={labels}
                onToggle={signed ? undefined : toggle}
                className="w-full select-none touch-manipulation"
              />
              {!signed && <p className="mt-1 text-center text-xs text-muted">{t("contracts.damagesHint")}</p>}
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              {damages.length === 0 ? (
                <p className="rounded-[var(--radius-control)] border border-dashed border-slate-300 p-4 text-center text-sm text-muted">
                  {t("contracts.damagesNone")}
                </p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {damages.map((d, i) => (
                    <li key={d.zone} className="flex items-center gap-2">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-red-600 text-xs font-bold text-white">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-ink">{labels[d.zone]}</p>
                        <Input
                          value={d.note ?? ""}
                          maxLength={200}
                          placeholder={t("contracts.damageNote")}
                          aria-label={`${t("contracts.damageNote")} — ${labels[d.zone]}`}
                          onChange={(e) =>
                            setDamages((list) => list.map((x) => (x.zone === d.zone ? { ...x, note: e.target.value } : x)))
                          }
                          className="mt-1 h-9"
                        />
                      </div>
                      {!signed && (
                        <Button variant="ghost" size="sm" onClick={() => toggle(d.zone as DamageZone)} aria-label={t("contracts.photos.remove")}>
                          <Trash2 aria-hidden className="size-4" />
                        </Button>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("contracts.sections.driver")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 @xl:grid-cols-2">
            <div className="@xl:col-span-2">
              <IdScanner locale={locale} messages={messages} mode={{ kind: "fill", onFill: fillDriver }} compact />
            </div>
            <Field id="driver_full_name" label={t("contracts.fields.driverName")} error={err("driver_full_name")}>
              <Input id="driver_full_name" name="driver_full_name" defaultValue={v("driver_full_name", d2.full_name)} autoComplete="off" />
            </Field>
            <Field id="driver_id_number" label={t("contracts.fields.driverId")} error={err("driver_id_number")}>
              <Input id="driver_id_number" name="driver_id_number" defaultValue={v("driver_id_number", d2.id_number)} dir="ltr" autoComplete="off" />
            </Field>
            <Field id="driver_license_number" label={t("contracts.fields.driverLicense")} error={err("driver_license_number")}>
              <Input id="driver_license_number" name="driver_license_number" defaultValue={v("driver_license_number", d2.license_number)} dir="ltr" autoComplete="off" />
            </Field>
            <Field id="driver_license_issued_on" label={t("contracts.fields.driverLicenseDate")} error={err("driver_license_issued_on")}>
              <Input id="driver_license_issued_on" name="driver_license_issued_on" type="date" defaultValue={v("driver_license_issued_on", d2.license_issued_on)} />
            </Field>
            <Field id="driver_phone" label={t("contracts.fields.driverPhone")} error={err("driver_phone")}>
              <Input id="driver_phone" name="driver_phone" type="tel" defaultValue={v("driver_phone", d2.phone)} dir="ltr" placeholder="+212 6…" />
            </Field>
            <Field id="driver_address" label={t("contracts.fields.driverAddress")} error={err("driver_address")}>
              <Input id="driver_address" name="driver_address" defaultValue={v("driver_address", d2.address)} />
            </Field>
          </CardContent>
        </Card>
      </fieldset>

      <Card>
        <CardHeader>
          <CardTitle>{t("contracts.sections.return")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 @xl:grid-cols-2">
          <Field id="mileage_in" label={t("contracts.fields.mileageIn")} error={err("mileage_in")}>
            <Input id="mileage_in" name="mileage_in" inputMode="numeric" defaultValue={v("mileage_in", initial.mileage_in)} dir="ltr" />
          </Field>
          <FuelPicker id="fuel_in" label={t("contracts.fields.fuelIn")} value={fuelIn} onChange={setFuelIn} optional />
          <Field id="notes" label={t("contracts.fields.notes")} error={err("notes")} className="@xl:col-span-2">
            <Textarea id="notes" name="notes" rows={3} maxLength={2000} defaultValue={v("notes", initial.notes)} />
          </Field>
        </CardContent>
      </Card>

      {state.error && <Alert>{state.error}</Alert>}
      {state.success && <Alert tone="success">{state.success}</Alert>}
      <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex justify-end lg:bottom-3">
        <SubmitButton className="shadow-lg">{t("contracts.save")}</SubmitButton>
      </div>
    </form>
  );
}

function FuelPicker({
  id,
  label,
  value,
  onChange,
  optional = false,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (n: number | null) => void;
  optional?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium text-slate-700">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex items-end gap-1" dir="ltr">
        {Array.from({ length: 9 }, (_, n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}/8`}
            onClick={() => onChange(optional && value === n ? null : n)}
            className={`flex h-10 flex-1 items-end justify-center rounded-md pb-1 text-[0.65rem] font-semibold transition-colors ${
              value != null && n <= value ? "bg-ink text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            } ${value === n ? "ring-2 ring-gold-500 ring-offset-1" : ""}`}
          >
            {n === 0 ? "E" : n === 8 ? "F" : n === 4 ? "½" : ""}
          </button>
        ))}
      </div>
      <FuelGauge value={value} label={label} />
    </div>
  );
}

// --- Departure photos ------------------------------------------------------------

export function ContractPhotos({
  locale,
  messages,
  contractId,
  photos,
  signed,
}: Common & { photos: { path: string; url: string | null }[]; signed: boolean }) {
  const t = useT(messages);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const left = MAX_CONTRACT_PHOTOS - photos.length;

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files).slice(0, left)) {
        const blob = await compressImage(file, 1400, 0.8);
        const path = `contracts/${contractId}/photo-${crypto.randomUUID()}.webp`;
        const { error: upErr } = await getBrowserClient()
          .storage.from("contract-files")
          .upload(path, blob, { contentType: "image/webp", upsert: false });
        if (upErr) throw upErr;
        const res = await addContractPhotoAction(locale, contractId, path);
        if (!res.ok) throw new Error(res.error);
      }
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("contracts.photos.failed"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
      startTransition(() => router.refresh());
    }
  }

  async function remove(path: string) {
    if (!window.confirm(t("contracts.photos.removeConfirm"))) return;
    setBusy(true);
    const res = await removeContractPhotoAction(locale, contractId, path);
    if (!res.ok) setError(res.error ?? t("contracts.photos.failed"));
    setBusy(false);
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">{t("contracts.photos.hint", { count: MAX_CONTRACT_PHOTOS })}</p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.path} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
            {p.url && (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL of a private file
              <img src={p.url} alt={t("contracts.photos.alt", { n: i + 1 })} className="size-full object-cover" loading="lazy" />
            )}
            {!signed && (
              <button
                type="button"
                onClick={() => remove(p.path)}
                disabled={busy}
                aria-label={t("contracts.photos.remove")}
                className="absolute end-1 top-1 grid size-7 place-items-center rounded-full bg-black/60 text-white hover:bg-red-600"
              >
                <Trash2 aria-hidden className="size-3.5" />
              </button>
            )}
          </li>
        ))}
        {!signed && left > 0 && (
          <li>
            <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:border-gold-500 hover:bg-gold-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500">
              {busy ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Camera aria-hidden className="size-5" />}
              {t("contracts.photos.add")}
              <input
                ref={input}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="sr-only"
                disabled={busy}
                onChange={(e) => upload(e.target.files)}
              />
            </label>
          </li>
        )}
      </ul>
      {photos.length === 0 && signed && <p className="text-sm text-muted">{t("contracts.photos.none")}</p>}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}

// --- Signature -------------------------------------------------------------------

export function SignaturePad({
  locale,
  messages,
  contractId,
  defaultName,
}: Common & { defaultName: string }) {
  const t = useT(messages);
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    const rect = c.getBoundingClientRect();
    c.width = Math.round(rect.width * ratio);
    c.height = Math.round(rect.height * ratio);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0b1b3a";
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function clear() {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.restore();
    setEmpty(true);
  }

  async function confirm() {
    const c = canvas.current;
    if (!c || empty) {
      setError(t("contracts.signature.empty"));
      return;
    }
    if (name.trim().length < 2) {
      setError(t("form.fixErrors"));
      return;
    }
    if (!window.confirm(t("contracts.signature.confirmText"))) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
      if (!blob) throw new Error();
      const path = `contracts/${contractId}/signature-${crypto.randomUUID()}.png`;
      const { error: upErr } = await getBrowserClient().storage.from("contract-files").upload(path, blob, { contentType: "image/png" });
      if (upErr) throw upErr;
      const res = await signContractAction(locale, contractId, path, name);
      if (!res.ok) throw new Error(res.error);
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t("contracts.signature.failed"));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">{t("contracts.signature.hint")}</p>
      <div className="relative">
        <canvas
          ref={canvas}
          aria-label={t("contracts.sections.signature")}
          className="h-48 w-full touch-none rounded-[var(--radius-card)] border-2 border-dashed border-slate-300 bg-white"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            const ctx = e.currentTarget.getContext("2d");
            const p = point(e);
            ctx?.beginPath();
            ctx?.moveTo(p.x, p.y);
            ctx?.lineTo(p.x + 0.1, p.y + 0.1);
            ctx?.stroke();
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const ctx = e.currentTarget.getContext("2d");
            const p = point(e);
            ctx?.lineTo(p.x, p.y);
            ctx?.stroke();
            if (empty) setEmpty(false);
          }}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
        />
        {empty && (
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <PenLine aria-hidden className="size-4" />
              {t("contracts.signature.placeholder")}
            </span>
          </span>
        )}
      </div>
      <Field id="signer_name" label={t("contracts.fields.signerName")}>
        <Input id="signer_name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={clear} disabled={busy || empty}>
          <Eraser aria-hidden />
          {t("contracts.signature.clear")}
        </Button>
        <Button onClick={confirm} disabled={busy} className="flex-1 sm:flex-none">
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />}
          {t("contracts.signature.confirm")}
        </Button>
      </div>
    </div>
  );
}

// --- Share on WhatsApp -----------------------------------------------------------

export function ShareContract({
  locale,
  messages,
  contractId,
  phone,
  message,
}: Common & { phone: string; message: string }) {
  const t = useT(messages);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function create() {
    setBusy(true);
    setError(null);
    const res = await shareContractAction(locale, contractId);
    setBusy(false);
    if (!res.ok || !res.url) setError(res.error ?? t("errors.generic"));
    else setUrl(res.url);
  }

  if (!url) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-slate-600">{t("contracts.share.hint")}</p>
        {error && <Alert>{error}</Alert>}
        <Button variant="whatsapp" onClick={create} disabled={busy}>
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : <WhatsAppIcon />}
          {t("contracts.share.create")}
        </Button>
      </div>
    );
  }
  return (
    <div className="animate-feedback flex flex-col gap-3 rounded-[var(--radius-card)] border border-gold-300 bg-gold-50 p-3" role="status">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Link2 aria-hidden className="size-4 text-gold-700" />
        {t("contracts.share.ready")}
      </p>
      <Input readOnly value={url} dir="ltr" className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label={t("contracts.share.ready")} />
      <div className="flex flex-wrap gap-2">
        <a
          href={whatsappLink(phone, `${message}\n${url}`)}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "whatsapp", size: "sm" })}
        >
          <WhatsAppIcon />
          {t("contracts.share.send")}
        </a>
        <Button
          variant="secondary"
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? t("contracts.share.copied") : t("contracts.share.copy")}
        </Button>
      </div>
      <p className="text-xs text-muted">{t("contracts.share.expires")}</p>
    </div>
  );
}
