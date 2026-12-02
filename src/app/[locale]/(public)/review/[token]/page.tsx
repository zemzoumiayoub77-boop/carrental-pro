import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Clock, LinkIcon, MessageCircleHeart } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { whatsappLink } from "@/lib/format";
import { getCompany } from "@/features/public/queries";
import { getInvitationInfo } from "@/features/reviews/queries";
import { reviewTokenSchema } from "@/features/reviews/schemas";
import { ReviewForm } from "@/features/reviews/components/review-form";
import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/shared/brand-icons";

/** Personal review page, reached only from the link the agency sends. Never indexed. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("reviews.form.metaTitle"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default function ReviewPage(props: PageProps<"/[locale]/review/[token]">) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Suspense fallback={<div className="h-[32rem] animate-pulse rounded-[var(--radius-card)] bg-slate-100" />}>
        <Review {...props} />
      </Suspense>
    </div>
  );
}

async function Review({ params }: PageProps<"/[locale]/review/[token]">) {
  const locale = await getLocale();
  const t = await getT();
  const { token: raw } = await params;
  const token = reviewTokenSchema.safeParse(raw).success ? raw : null;
  const [info, company] = await Promise.all([token ? getInvitationInfo(token) : { state: "invalid" as const }, getCompany()]);

  if (info.state !== "valid" || !token) {
    const Icon = info.state === "expired" ? Clock : info.state === "used" ? MessageCircleHeart : LinkIcon;
    const key = info.state === "expired" ? "expired" : info.state === "used" ? "used" : "invalid";
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-gold-50 text-gold-700">
          <Icon aria-hidden className="size-8" strokeWidth={1.5} />
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t(`reviews.form.${key}Title`)}</h1>
        <p className="text-slate-600">{t(`reviews.form.${key}Text`)}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={`/${locale}`} className={buttonVariants({ variant: "dark" })}>
            {t("reviews.form.backHome")}
          </Link>
          {key !== "used" && (
            <a
              href={whatsappLink(company.whatsapp, t("reviews.form.askNewLink"))}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "whatsapp" })}
            >
              <WhatsAppIcon />
              {t("reviews.form.contactAgency")}
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-600">{company.name}</span>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{t("reviews.form.title")}</h1>
        <span aria-hidden className="gold-rule" />
        <p className="text-slate-600">{t("reviews.form.lead", { name: info.first_name, vehicle: info.vehicle })}</p>
      </div>
      <div className="rounded-[var(--radius-card)] border border-slate-200 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <ReviewForm
          locale={locale}
          token={token}
          defaults={{ name: info.suggested_name, city: info.city }}
          turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
          labels={{
            rating: t("reviews.form.rating"),
            ratingN: [1, 2, 3, 4, 5].map((n) => t(`reviews.form.ratingN.${n}` as "reviews.form.ratingN.1")),
            displayName: t("reviews.form.displayName"),
            displayNameHint: t("reviews.form.displayNameHint"),
            city: t("reviews.form.city"),
            comment: t("reviews.form.comment"),
            commentHint: t("reviews.form.commentHint"),
            showVehicle: t("reviews.form.showVehicle", { vehicle: info.vehicle }),
            submit: t("reviews.form.submit"),
            sending: t("reviews.form.sending"),
            thanksTitle: t("reviews.form.thanksTitle"),
            thanksText: t("reviews.form.thanksText"),
            backHome: t("reviews.form.backHome"),
            captchaUnavailable: t("captcha.unavailable"),
          }}
        />
      </div>
      <p className="text-xs text-muted">{t("reviews.form.privacy")}</p>
    </div>
  );
}
