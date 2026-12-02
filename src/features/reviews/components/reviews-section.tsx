import { Quote } from "lucide-react";
import { getLocale, getT } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { intlLocale } from "@/i18n/config";
import { getPublishedReviews } from "../queries";
import { ReviewsCarousel } from "./reviews-carousel";
import { Stars } from "./stars";

/**
 * Home page: "They trust us — customer reviews". Real, approved reviews only;
 * the section is not shown at all until the first review is approved, so the
 * site never displays an invented rating or count.
 */
export async function ReviewsSection() {
  const [{ count, average, items }, locale, t] = await Promise.all([getPublishedReviews(9), getLocale(), getT()]);
  if (count === 0 || average === null || items.length === 0) return null;
  const avg = new Intl.NumberFormat(intlLocale[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(average);

  return (
    <section className="bg-mist" aria-labelledby="reviews-title">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-3">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-600">{t("reviews.home.eyebrow")}</span>
            <h2 id="reviews-title" className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {t("reviews.home.title")}
            </h2>
            <span aria-hidden className="gold-rule" />
          </div>
          <div className="reveal flex items-center gap-4 rounded-[var(--radius-card)] border border-gold-300/60 bg-white px-5 py-4 shadow-[var(--shadow-card)]">
            <span className="font-display text-4xl font-semibold text-ink tabular">{avg}</span>
            <div className="flex flex-col gap-1">
              <Stars rating={average} label={t("reviews.home.averageLabel", { value: avg })} />
              <span className="text-sm text-muted">{t("reviews.home.count", { count })}</span>
            </div>
          </div>
        </div>

        <div className="mt-10">
          <ReviewsCarousel labels={{ prev: t("reviews.home.prev"), next: t("reviews.home.next") }}>
            {items.map((r) => (
              <li
                key={r.id}
                className="reveal group flex w-[85%] shrink-0 snap-start flex-col gap-4 rounded-[var(--radius-card)] border border-slate-200 bg-white p-6 shadow-[var(--shadow-card)] transition-all duration-500 ease-[var(--ease-premium)] hover:-translate-y-1 hover:border-gold-300 hover:shadow-[var(--shadow-raised)] sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <Stars rating={r.rating} label={t("reviews.ratingOutOf", { value: r.rating })} />
                  <Quote aria-hidden className="size-6 text-gold-300 transition-colors duration-500 group-hover:text-gold-500" strokeWidth={1.5} />
                </div>
                <blockquote className="flex-1 text-[15px] leading-relaxed text-slate-700">
                  <p>{r.comment}</p>
                </blockquote>
                <footer className="flex flex-col gap-0.5 border-t border-slate-100 pt-4 text-sm">
                  <span className="font-semibold text-ink">
                    {r.display_name}
                    {r.city && <span className="font-normal text-muted"> · {r.city}</span>}
                  </span>
                  <span className="text-xs text-muted">
                    {r.vehicle && <>{t("reviews.home.rented", { vehicle: r.vehicle })} · </>}
                    {formatDate(r.published_at, locale, { day: "numeric", month: "long", year: "numeric" })}
                  </span>
                </footer>
              </li>
            ))}
          </ReviewsCarousel>
        </div>
      </div>
    </section>
  );
}
