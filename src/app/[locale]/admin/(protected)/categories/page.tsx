import { Suspense } from "react";
import { getLocale, getT } from "@/i18n/server";
import { hasRole, requireStaff, ROLES } from "@/lib/auth/dal";
import { localized } from "@/lib/format";
import { listCategoriesWithCounts } from "@/features/fleet/catalogue/queries";
import { deleteCategoryAction } from "@/features/fleet/catalogue/actions";
import { CategoryForm } from "@/features/fleet/catalogue/components/catalogue-forms";
import { CatalogueRow, CatalogueScreen, commonLabels, Flash, ListCard, MutedBadge } from "@/features/fleet/catalogue/catalogue-page";
import { AccessDenied, PageSkeleton } from "@/components/shared/access-denied";

export default function CategoriesPage({ searchParams }: PageProps<"/[locale]/admin/categories">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Categories searchParams={searchParams} />
    </Suspense>
  );
}

async function Categories({ searchParams }: { searchParams: PageProps<"/[locale]/admin/categories">["searchParams"] }) {
  const staff = await requireStaff();
  if (!hasRole(staff, ROLES.managers)) return <AccessDenied />;
  const locale = await getLocale();
  const t = await getT();
  const params = await searchParams;
  const items = await listCategoriesWithCounts();
  const base = `/${locale}/admin/categories`;
  const editing = typeof params.edit === "string" ? items.find((i) => i.id === params.edit) : undefined;
  const showEditor = !!editing || params.new === "1";
  const labels = { name: t("fleet.categories.name"), sortOrder: t("fleet.categories.sortOrder") };

  return (
    <CatalogueScreen
      title={t("fleet.categories.title")}
      description={t("fleet.categories.subtitle")}
      addLabel={t("fleet.categories.add")}
      addHref={`${base}?new=1`}
      flash={<Flash t={t} params={params} inUseKey="fleet.categories.inUse" />}
      editor={
        showEditor
          ? {
              title: editing ? t("fleet.categories.edit") : t("fleet.categories.add"),
              form: <CategoryForm key={editing?.id ?? "new"} locale={locale} item={editing} cancelHref={base} common={commonLabels(t)} labels={labels} />,
            }
          : undefined
      }
    >
      {items.length === 0 ? (
        <p className="text-sm text-slate-600">{t("fleet.categories.empty")}</p>
      ) : (
        <ListCard>
          {items.map((c) => (
            <CatalogueRow
              key={c.id}
              id={c.id}
              locale={locale}
              t={t}
              title={localized(c.name, locale)}
              badge={<MutedBadge>{t("fleet.categories.vehicles", { count: c.vehicleCount })}</MutedBadge>}
              meta={[c.name.fr, c.name.ar, c.name.en].filter(Boolean).join(" · ")}
              editHref={`${base}?edit=${c.id}`}
              deleteAction={deleteCategoryAction}
              deleteConfirm={t("fleet.categories.deleteConfirm")}
            />
          ))}
        </ListCard>
      )}
    </CatalogueScreen>
  );
}
