import "server-only";
import type { Translator } from "@/i18n/translator";
import { FUEL_TYPES, TRANSMISSIONS, VEHICLE_FEATURES, VEHICLE_STATUSES } from "../constants";
import type { VehicleFormLabels } from "./components/vehicle-form";
import type { PhotoLabels } from "./components/photo-manager";

const FIELD_KEYS = [
  "category", "brand", "model", "year", "plate", "plateHint", "vin", "color", "transmission", "fuel",
  "seats", "doors", "luggage", "mileage", "dailyRate", "dailyRateHint", "deposit", "minAge", "minLicense",
  "description", "status", "published", "publishedHint", "featured", "featuredHint",
  "includedKm", "includedKmHint", "longMinDays", "longRate", "longHint", "insurance", "inspection", "vignette",
  "registration", "oilDate", "oilKm", "papersHint",
] as const;

export function vehicleFormLabels(t: Translator): VehicleFormLabels {
  return {
    sections: {
      identity: t("fleet.vehicles.sections.identity"),
      specs: t("fleet.vehicles.sections.specs"),
      pricing: t("fleet.vehicles.sections.pricing"),
      rules: t("fleet.vehicles.sections.rules"),
      description: t("fleet.vehicles.sections.description"),
      features: t("fleet.vehicles.sections.features"),
      visibility: t("fleet.vehicles.sections.visibility"),
      papers: t("fleet.vehicles.sections.papers"),
    },
    fields: Object.fromEntries(FIELD_KEYS.map((k) => [k, t(`fleet.vehicles.fields.${k}`)])),
    status: Object.fromEntries(VEHICLE_STATUSES.map((k) => [k, t(`fleet.status.${k}`)])),
    transmission: Object.fromEntries(TRANSMISSIONS.map((k) => [k, t(`fleet.transmission.${k}`)])),
    fuel: Object.fromEntries(FUEL_TYPES.map((k) => [k, t(`fleet.fuel.${k}`)])),
    features: Object.fromEntries(VEHICLE_FEATURES.map((k) => [k, t(`fleet.features.${k}`)])),
    langs: { fr: t("form.langFr"), ar: t("form.langAr"), en: t("form.langEn") },
    save: t("form.save"),
    saving: t("form.saving"),
  };
}

export function photoLabels(t: Translator): PhotoLabels {
  return {
    hint: t("fleet.photos.hint"),
    add: t("fleet.photos.add"),
    uploading: t("fleet.photos.uploading"),
    cover: t("fleet.photos.cover"),
    makeCover: t("fleet.photos.makeCover"),
    moveEarlier: t("fleet.photos.moveEarlier"),
    moveLater: t("fleet.photos.moveLater"),
    delete: t("fleet.photos.delete"),
    deleteConfirm: t("fleet.photos.deleteConfirm"),
    empty: t("fleet.photos.empty"),
    notImage: t("fleet.photos.notImage"),
    failed: t("fleet.photos.failed"),
  };
}
