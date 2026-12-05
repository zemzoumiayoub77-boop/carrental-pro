export const VEHICLE_IMAGES_BUCKET = "vehicle-images";

/** Public URL of a vehicle photo (bucket is public: marketing images only). */
export function vehicleImageUrl(storagePath: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const encoded = storagePath.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/${VEHICLE_IMAGES_BUCKET}/${encoded}`;
}

/** Only paths we generate are accepted: vehicles/<vehicle-uuid>/<uuid>.webp */
export function isValidVehicleImagePath(path: string, vehicleId: string): boolean {
  const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  return new RegExp(`^vehicles/${vehicleId}/${uuid}\\.webp$`).test(path) && new RegExp(`^${uuid}$`).test(vehicleId);
}

/** Public URL of the agency logo (public "agency-assets" bucket). */
export function agencyLogoUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return `${base}/storage/v1/object/public/agency-assets/${path.split("/").map(encodeURIComponent).join("/")}`;
}
