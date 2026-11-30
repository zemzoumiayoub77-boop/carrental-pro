export const VEHICLE_FEATURES = ["ac", "bluetooth", "usb", "carplay", "gps", "camera", "4x4", "leather"] as const;
export type VehicleFeature = (typeof VEHICLE_FEATURES)[number];

export const VEHICLE_STATUSES = ["active", "maintenance", "retired"] as const;
export const TRANSMISSIONS = ["manual", "automatic"] as const;
export const FUEL_TYPES = ["petrol", "diesel", "hybrid", "electric"] as const;
export const LOCATION_TYPES = ["agency", "airport", "train_station", "hotel_delivery", "city"] as const;
export const EXTRA_PRICING = ["per_day", "per_rental"] as const;

/** Cache tag for public catalogue pages (Phase 3) — invalidated on every fleet change. */
export const CATALOGUE_TAG = "catalogue";
