import "server-only";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { Translator, MessageKey } from "@/i18n/translator";
import { Alert } from "@/components/ui/form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader } from "@/components/shared/page-header";
import type { CommonLabels } from "./components/catalogue-forms";

/** Feedback banners driven by ?saved / ?deleted / ?error after a redirect. */
export function Flash({ t, params, inUseKey }: { t: Translator; params: Record<string, unknown>; inUseKey?: MessageKey }) {
  if (params.saved) return <Alert tone="success">{t("form.saved")}</Alert>;
  if (params.deleted) return <Alert tone="success">{t("form.deleted")}</Alert>;
  if (params.error === "in_use" && inUseKey) return <Alert>{t(inUseKey)}</Alert>;
  if (params.error === "forbidden") return <Alert>{t("errors.forbidden")}</Alert>;
  if (params.error) return <Alert>{t("errors.generic")}</Alert>;
  return null;
}

export function commonLabels(t: Translator): CommonLabels {
  return {
    save: t("form.save"),
    saving: t("form.saving"),
    cancel: t("form.cancel"),
    langs: { fr: t("form.langFr"), ar: t("form.langAr"), en: t("form.langEn") },
  };
}

/** List + editor layout shared by the catalogue screens. */
export function CatalogueScreen({
  title,
  description,
  addLabel,
  addHref,
  flash,
  editor,
  children,
}: {
  title: string;
  description: string;
  addLabel: string;
  addHref: string;
  flash: React.ReactNode;
  editor?: { title: string; form: React.ReactNode };
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={title}
        description={description}
        actions={
          !editor && (
            <Link href={addHref} className={buttonVariants()}>
              <Plus aria-hidden />
              {addLabel}
            </Link>
          )
        }
      />
      {flash}
      {editor && (
        <Card className="border-brand-200">
          <CardHeader>
            <CardTitle>{editor.title}</CardTitle>
          </CardHeader>
          <CardContent>{editor.form}</CardContent>
        </Card>
      )}
      {children}
    </div>
  );
}

/** One row of a catalogue list with Edit / Delete controls. */
export function CatalogueRow({
  title,
  meta,
  badge,
  editHref,
  deleteAction,
  deleteConfirm,
  id,
  locale,
  t,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  badge?: React.ReactNode;
  editHref: string;
  deleteAction: (formData: FormData) => Promise<void>;
  deleteConfirm: string;
  id: string;
  locale: string;
  t: Translator;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
          {title}
          {badge}
        </p>
        {meta && <p className="mt-0.5 text-sm text-slate-600">{meta}</p>}
      </div>
      <div className="flex items-center gap-1">
        <Link href={editHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <Pencil aria-hidden />
          {t("form.edit")}
        </Link>
        <form action={deleteAction}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmit
            confirm={deleteConfirm}
            variant="ghost"
            className="text-red-600 hover:bg-red-50"
            ariaLabel={t("form.delete")}
          >
            <Trash2 aria-hidden />
          </ConfirmSubmit>
        </form>
      </div>
    </li>
  );
}

export function ListCard({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </Card>
  );
}

export function MutedBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{children}</span>
  );
}
