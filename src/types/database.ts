/**
 * Database types (hand-written to mirror supabase/migrations).
 *
 * Once a Supabase project is linked, replace this file with generated types:
 *   npm run db:types
 * The shape below follows the generator's format so the swap is drop-in.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** Translated text stored as jsonb. French is always present. */
export type I18nText = { fr: string; ar?: string; en?: string };

export type StaffRole = "owner" | "manager" | "agent";
export type VehicleStatus = "active" | "maintenance" | "retired";
export type Transmission = "manual" | "automatic";
export type FuelType = "petrol" | "diesel" | "hybrid" | "electric";
export type ReservationStatus = "pending" | "confirmed" | "rejected" | "cancelled" | "active" | "completed" | "no_show";
export type ReservationSource = "website" | "whatsapp" | "phone" | "walk_in" | "admin";
export type BlockKind = "reservation" | "maintenance" | "other";
export type LocationType = "agency" | "airport" | "train_station" | "hotel_delivery" | "city";
export type ExtraPricing = "per_day" | "per_rental";
export type DocumentType = "driver_license" | "national_id" | "passport" | "other";
export type PaymentMethod = "cash" | "card" | "transfer" | "cheque" | "other";
export type PaymentKind = "rental" | "deposit" | "deposit_refund" | "fee" | "refund";
export type ExpenseCategory =
  | "fuel"
  | "maintenance"
  | "repair"
  | "insurance"
  | "taxes"
  | "cleaning"
  | "rent"
  | "salaries"
  | "marketing"
  | "other";
export type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "refunded";
export type ReviewStatus = "pending" | "approved" | "rejected";

type Rel = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};
type Table<Row, RequiredOnInsert extends keyof Row, Relationships extends Rel[] = []> = {
  Row: Row;
  Insert: Pick<Row, RequiredOnInsert> & Partial<Row>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

type Timestamps = { created_at: string; updated_at: string };

export type StaffProfile = {
  id: string;
  full_name: string;
  phone: string | null;
  role: StaffRole;
  is_active: boolean;
  preferred_locale: string;
} & Timestamps;

/** Up to 4 free-text lines, translated (e.g. "Mon–Sat 8:30–19:00"). */
export type OpeningHours = { lines?: I18nText[] };

export type CompanySettings = {
  id: boolean;
  company_name: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  address: I18nText;
  city: string;
  social_links: Record<string, string>;
  opening_hours: OpeningHours;
  currency: string;
  timezone: string;
  buffer_minutes: number;
  grace_minutes: number;
  min_rental_days: number;
  max_rental_days: number;
  min_notice_hours: number;
  max_pending_per_customer: number;
  default_deposit_mad: number;
  legal_rc: string;
  legal_ice: string;
  legal_if: string;
  legal_patente: string;
  logo_path: string | null;
  stamp_path: string | null;
  contract_prefix: string;
  /** { fr?: string; ar?: string } — general terms printed on the contract. */
  contract_terms: { fr?: string; ar?: string };
  agency_id: string;
  updated_at: string;
};

export type PushSubscriptionRow = {
  id: string;
  staff_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string | null;
  created_at: string;
};
export type PushConfig = { id: boolean; public_key: string; private_key: string; subject: string; created_at: string };

export type Agency = { id: string; name: string; created_at: string };

/** A damage marked on the car diagram: zone code + optional note. */
export type ContractDamage = { zone: string; note?: string };
export type SecondDriver = {
  full_name?: string;
  id_number?: string;
  license_number?: string;
  license_issued_on?: string;
  address?: string;
  phone?: string;
};

export type Contract = {
  id: string;
  agency_id: string;
  reservation_id: string;
  number: string;
  second_driver: SecondDriver;
  mileage_out: number | null;
  fuel_out: number | null;
  mileage_in: number | null;
  fuel_in: number | null;
  damages: ContractDamage[];
  notes: string | null;
  photos: string[];
  signature_path: string | null;
  signer_name: string | null;
  signed_at: string | null;
  share_token_hash: string | null;
  share_expires_at: string | null;
  created_by: string | null;
} & Timestamps;

export type VehicleAlertKind = "insurance" | "inspection" | "vignette" | "registration" | "oil_change";
export type VehicleAlert = {
  vehicle_id: string;
  brand: string;
  model: string;
  plate_number: string;
  kind: VehicleAlertKind;
  due_on: string | null;
  due_km: number | null;
  mileage_km: number;
  days_left: number | null;
};

export type VehicleCategory = { id: string; slug: string; name: I18nText; sort_order: number } & Timestamps;

export type Location = {
  id: string;
  name: I18nText;
  type: LocationType;
  address: I18nText | null;
  city: string;
  pickup_fee_mad: number;
  return_fee_mad: number;
  is_active: boolean;
  sort_order: number;
} & Timestamps;

export type Vehicle = {
  id: string;
  slug: string;
  category_id: string;
  brand: string;
  model: string;
  year: number;
  plate_number: string;
  vin: string | null;
  color: string | null;
  transmission: Transmission;
  fuel_type: FuelType;
  seats: number;
  doors: number;
  luggage: number;
  has_ac: boolean;
  mileage_km: number;
  base_daily_rate_mad: number;
  deposit_mad: number;
  min_driver_age: number;
  min_license_years: number;
  description: I18nText;
  features: string[];
  status: VehicleStatus;
  is_published: boolean;
  is_featured: boolean;
  sort_order: number;
  deleted_at: string | null;
  included_km_per_day: number | null;
  long_rental_min_days: number | null;
  long_rental_daily_rate_mad: number | null;
  insurance_expires_on: string | null;
  inspection_due_on: string | null;
  vignette_expires_on: string | null;
  registration_expires_on: string | null;
  oil_change_due_on: string | null;
  oil_change_due_km: number | null;
  agency_id: string;
} & Timestamps;

export type VehicleImage = {
  id: string;
  vehicle_id: string;
  storage_path: string;
  alt: I18nText | null;
  sort_order: number;
  is_cover: boolean;
  created_at: string;
};

export type SeasonalRate = {
  id: string;
  vehicle_id: string | null;
  category_id: string | null;
  name: string;
  period: string;
  daily_rate_mad: number | null;
  adjustment_percent: number | null;
  min_days: number;
} & Timestamps;

export type DurationDiscount = { id: string; min_days: number; percent: number; created_at: string };

export type Extra = {
  id: string;
  code: string;
  name: I18nText;
  description: I18nText | null;
  price_mad: number;
  pricing: ExtraPricing;
  max_quantity: number;
  is_active: boolean;
  sort_order: number;
} & Timestamps;

export type Customer = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  whatsapp: string | null;
  date_of_birth: string | null;
  nationality: string | null;
  id_document_type: DocumentType | null;
  id_document_number: string | null;
  driver_license_number: string | null;
  license_issued_on: string | null;
  address: string | null;
  city: string | null;
  preferred_locale: string;
  is_blacklisted: boolean;
  blacklist_reason: string | null;
  notes: string | null;
  consent_at: string | null;
} & Timestamps;

export type CustomerDocument = {
  id: string;
  customer_id: string;
  type: DocumentType;
  side: "front" | "back" | null;
  storage_path: string;
  uploaded_by: string | null;
  created_at: string;
};

export type Reservation = {
  id: string;
  reference: string;
  customer_id: string;
  vehicle_id: string;
  pickup_location_id: string;
  return_location_id: string;
  start_at: string;
  end_at: string;
  status: ReservationStatus;
  source: ReservationSource;
  rental_days: number;
  daily_rate_mad: number;
  subtotal_mad: number;
  extras_total_mad: number;
  fees_mad: number;
  discount_mad: number;
  total_mad: number;
  deposit_mad: number;
  customer_message: string | null;
  flight_number: string | null;
  internal_notes: string | null;
  locale: string;
  rejection_reason: string | null;
  terms_version: string | null;
  privacy_version: string | null;
  decided_by: string | null;
  decided_at: string | null;
  picked_up_at: string | null;
  returned_at: string | null;
  created_by: string | null;
} & Timestamps;

export type ReservationExtra = {
  reservation_id: string;
  extra_id: string;
  quantity: number;
  unit_price_mad: number;
  total_mad: number;
};

export type ReservationStatusHistory = {
  id: number;
  reservation_id: string;
  from_status: ReservationStatus | null;
  to_status: ReservationStatus;
  changed_by: string | null;
  note: string | null;
  created_at: string;
};

export type AvailabilityBlock = {
  id: string;
  vehicle_id: string;
  period: string;
  kind: BlockKind;
  reservation_id: string | null;
  reason: string | null;
  note: string | null;
  created_by: string | null;
} & Timestamps;

export type Payment = {
  id: string;
  reservation_id: string;
  kind: PaymentKind;
  method: PaymentMethod;
  amount_mad: number;
  received_at: string;
  recorded_by: string | null;
  note: string | null;
  receipt_number: string;
  reference: string | null;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
  created_at: string;
};

export type Expense = {
  id: string;
  spent_on: string;
  category: ExpenseCategory;
  amount_mad: number;
  method: PaymentMethod;
  vehicle_id: string | null;
  supplier: string | null;
  description: string;
  recorded_by: string | null;
  created_at: string;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
};

export type Review = {
  id: string;
  reservation_id: string;
  vehicle_id: string | null;
  display_name: string;
  city: string | null;
  rating: number;
  comment: string;
  locale: "fr" | "ar" | "en";
  status: ReviewStatus;
  submitted_at: string;
  moderated_at: string | null;
  moderated_by: string | null;
  published_at: string | null;
  rejection_reason: string | null;
};

/** Never holds the token itself, only its SHA-256. */
export type ReviewInvitation = {
  id: string;
  reservation_id: string;
  token_hash: string;
  created_by: string | null;
  created_at: string;
  expires_at: string;
  used_at: string | null;
};

export type DepositHeld = {
  reservation_id: string;
  reference: string;
  status: ReservationStatus;
  start_at: string;
  end_at: string;
  customer_name: string;
  customer_phone: string;
  vehicle_label: string;
  plate_number: string;
  deposit_expected_mad: number;
  deposit_held_mad: number;
};

export type ReservationPaymentSummary = {
  reservation_id: string;
  total_mad: number;
  deposit_mad: number;
  paid_mad: number;
  refunded_mad: number;
  fees_paid_mad: number;
  deposit_held_mad: number;
  payments_count: number;
  balance_mad: number;
  payment_status: PaymentStatus;
};

export type NotificationKind = "request_customer" | "request_staff" | "confirmed" | "rejected" | "cancelled" | "invitation";

export type NotificationLogEntry = {
  id: number;
  kind: NotificationKind;
  reservation_id: string | null;
  staff_id: string | null;
  recipient: string;
  subject: string;
  locale: string;
  status: "sent" | "failed" | "skipped";
  provider_id: string | null;
  error: string | null;
  created_at: string;
};

export type AuditLogEntry = {
  id: number;
  actor_id: string | null;
  action: "INSERT" | "UPDATE" | "DELETE";
  entity: string;
  entity_id: string | null;
  before: Json | null;
  after: Json | null;
  created_at: string;
};

export type Quote = {
  vehicle_id: string;
  start_at: string;
  end_at: string;
  rental_days: number;
  daily_rate_mad: number;
  subtotal_mad: number;
  discount_percent: number;
  discount_mad: number;
  extras: {
    extra_id: string;
    code: string;
    name: I18nText;
    pricing: ExtraPricing;
    quantity: number;
    unit_price_mad: number;
    total_mad: number;
  }[];
  extras_total_mad: number;
  fees_mad: number;
  total_mad: number;
  deposit_mad: number;
  currency: "MAD";
};

export type Database = {
  public: {
    Tables: {
      staff_profiles: Table<StaffProfile, "id" | "full_name">;
      company_settings: Table<
        CompanySettings,
        "company_name" | "phone" | "whatsapp_number" | "email" | "address" | "city"
      >;
      vehicle_categories: Table<VehicleCategory, "slug" | "name">;
      locations: Table<Location, "name" | "type" | "city">;
      vehicles: Table<
        Vehicle,
        | "category_id"
        | "brand"
        | "model"
        | "year"
        | "plate_number"
        | "transmission"
        | "fuel_type"
        | "seats"
        | "doors"
        | "base_daily_rate_mad",
        [
          {
            foreignKeyName: "vehicles_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "vehicle_categories";
            referencedColumns: ["id"];
          },
        ]
      >;
      vehicle_images: Table<
        VehicleImage,
        "vehicle_id" | "storage_path",
        [
          {
            foreignKeyName: "vehicle_images_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ]
      >;
      seasonal_rates: Table<
        SeasonalRate,
        "name" | "period",
        [
          {
            foreignKeyName: "seasonal_rates_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "vehicle_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seasonal_rates_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ]
      >;
      duration_discounts: Table<DurationDiscount, "min_days" | "percent">;
      extras: Table<Extra, "code" | "name" | "price_mad" | "pricing">;
      customers: Table<Customer, "full_name" | "phone">;
      customer_documents: Table<CustomerDocument, "customer_id" | "type" | "storage_path">;
      reservations: Table<
        Reservation,
        never,
        [
          {
            foreignKeyName: "reservations_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservations_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservations_pickup_location_id_fkey";
            columns: ["pickup_location_id"];
            isOneToOne: false;
            referencedRelation: "locations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reservations_return_location_id_fkey";
            columns: ["return_location_id"];
            isOneToOne: false;
            referencedRelation: "locations";
            referencedColumns: ["id"];
          },
        ]
      >;
      reservation_extras: Table<ReservationExtra, never>;
      reservation_status_history: Table<ReservationStatusHistory, never>;
      availability_blocks: Table<
        AvailabilityBlock,
        "vehicle_id" | "period" | "kind",
        [
          {
            foreignKeyName: "availability_blocks_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "availability_blocks_reservation_id_fkey";
            columns: ["reservation_id"];
            isOneToOne: true;
            referencedRelation: "reservations";
            referencedColumns: ["id"];
          },
        ]
      >;
      payments: Table<
        Payment,
        "reservation_id" | "kind" | "method" | "amount_mad",
        [
          {
            foreignKeyName: "payments_reservation_id_fkey";
            columns: ["reservation_id"];
            isOneToOne: false;
            referencedRelation: "reservations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_voided_by_fkey";
            columns: ["voided_by"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      expenses: Table<
        Expense,
        "spent_on" | "category" | "amount_mad" | "description",
        [
          {
            foreignKeyName: "expenses_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ]
      >;
      reviews: Table<
        Review,
        "reservation_id" | "display_name" | "rating" | "comment",
        [
          {
            foreignKeyName: "reviews_reservation_id_fkey";
            columns: ["reservation_id"];
            isOneToOne: true;
            referencedRelation: "reservations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ]
      >;
      review_invitations: Table<ReviewInvitation, "reservation_id" | "token_hash" | "expires_at">;
      agencies: Table<Agency, "name">;
      push_subscriptions: Table<
        PushSubscriptionRow,
        "endpoint" | "p256dh" | "auth",
        [
          {
            foreignKeyName: "push_subscriptions_staff_id_fkey";
            columns: ["staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
        ]
      >;
      push_config: Table<PushConfig, "public_key" | "private_key">;
      contracts: Table<
        Contract,
        "reservation_id" | "number",
        [
          {
            foreignKeyName: "contracts_reservation_id_fkey";
            columns: ["reservation_id"];
            isOneToOne: true;
            referencedRelation: "reservations";
            referencedColumns: ["id"];
          },
        ]
      >;
      audit_log: Table<AuditLogEntry, never>;
      notification_log: Table<NotificationLogEntry, "kind" | "recipient" | "subject" | "status">;
    };
    Views: {
      deposits_held: { Row: DepositHeld; Relationships: [] };
      reservation_payment_summary: {
        Row: ReservationPaymentSummary;
        Relationships: [
          {
            foreignKeyName: "reservation_payment_summary_reservation_id_fkey";
            columns: ["reservation_id"];
            isOneToOne: true;
            referencedRelation: "reservations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      is_vehicle_available: {
        Args: { p_vehicle_id: string; p_start_at: string; p_end_at: string; p_ignore_reservation_id?: string };
        Returns: boolean;
      };
      get_vehicle_busy_ranges: {
        Args: { p_vehicle_id: string; p_from: string; p_to: string };
        Returns: { starts_at: string; ends_at: string }[];
      };
      search_available_vehicles: { Args: { p_start_at: string; p_end_at: string }; Returns: string[] };
      quote_reservation: {
        Args: {
          p_vehicle_id: string;
          p_start_at: string;
          p_end_at: string;
          p_pickup_location_id: string;
          p_return_location_id: string;
          p_extras?: Json;
        };
        Returns: Json;
      };
      submit_reservation_request: { Args: { p: Json }; Returns: Json };
      transition_reservation: {
        Args: { p_reservation_id: string; p_to_status: ReservationStatus; p_note?: string };
        Returns: Reservation;
      };
      create_admin_reservation: { Args: { p: Json }; Returns: Reservation };
      admin_update_staff: {
        Args: { p_staff_id: string; p_role: StaffRole; p_is_active: boolean };
        Returns: StaffProfile;
      };
      check_rate_limit: { Args: { p_key: string; p_max: number; p_window_seconds: number }; Returns: boolean };
      lookup_reservation: { Args: { p_reference: string; p_phone: string }; Returns: Json };
      set_vehicle_cover: { Args: { p_image_id: string }; Returns: undefined };
      reschedule_reservation: {
        Args: { p_reservation_id: string; p_start_at: string; p_end_at: string };
        Returns: Reservation;
      };
      reorder_vehicle_images: { Args: { p_vehicle_id: string; p_image_ids: string[] }; Returns: undefined };
      record_payment: { Args: { p: Json }; Returns: Payment };
      void_payment: { Args: { p_payment_id: string; p_reason: string }; Returns: Payment };
      dashboard_summary: { Args: { p_months?: number }; Returns: Json };
      record_expense: { Args: { p: Json }; Returns: Expense };
      void_expense: { Args: { p_expense_id: string; p_reason: string }; Returns: Expense };
      financial_report: { Args: { p_from: string; p_to: string }; Returns: Json };
      create_review_invitation: { Args: { p_reservation_id: string }; Returns: string };
      review_invitation_info: { Args: { p_token: string }; Returns: Json };
      submit_review: { Args: { p_token: string; p: Json }; Returns: undefined };
      moderate_review: {
        Args: { p_review_id: string; p_status: ReviewStatus; p_reason?: string };
        Returns: Review;
      };
      delete_review: { Args: { p_review_id: string }; Returns: undefined };
      published_reviews: { Args: { p_limit?: number }; Returns: Json };
      create_contract: { Args: { p_reservation_id: string }; Returns: string };
      create_contract_share: { Args: { p_contract_id: string }; Returns: string };
      contract_id_by_token: { Args: { p_token: string }; Returns: string | null };
      vehicle_alerts: { Args: Record<string, never>; Returns: VehicleAlert[] };
      public_fleet_status: {
        Args: Record<string, never>;
        Returns: { vehicle_id: string; state: "available" | "rented" | "maintenance"; until: string | null }[];
      };
      payment_totals: {
        Args: {
          p_from: string;
          p_to: string;
          p_method?: PaymentMethod;
          p_kind?: PaymentKind;
          p_include_voided?: boolean;
        };
        Returns: Json;
      };
    };
    Enums: {
      staff_role: StaffRole;
      vehicle_status: VehicleStatus;
      transmission: Transmission;
      fuel_type: FuelType;
      reservation_status: ReservationStatus;
      reservation_source: ReservationSource;
      block_kind: BlockKind;
      location_type: LocationType;
      extra_pricing: ExtraPricing;
      document_type: DocumentType;
      payment_method: PaymentMethod;
      payment_kind: PaymentKind;
      expense_category: ExpenseCategory;
      review_status: ReviewStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
