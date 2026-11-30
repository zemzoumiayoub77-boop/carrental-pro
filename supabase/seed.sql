-- =============================================================================
-- CarRental Pro — Demo data (DEVELOPMENT ONLY)
--
-- Loaded by `supabase db reset` (local) or `supabase db push --remote --include-seed`
-- (development project). NEVER run against production: the password below is public.
-- Reservation dates are relative to now(), so the calendar always looks alive.
--
-- Local staff accounts (password for all three: CarRental-Dev-2026)
--   owner@carrental.test    owner
--   manager@carrental.test  manager
--   agent@carrental.test    agent
-- =============================================================================

-- Seed data is not an audited business action.
do $$
declare t text;
begin
  foreach t in array array['staff_profiles','company_settings','vehicle_categories','locations',
    'vehicles','vehicle_images','seasonal_rates','duration_discounts','extras','customers',
    'customer_documents','reservations','availability_blocks','payments'] loop
    execute format('alter table public.%I disable trigger audit_row_change', t);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Staff accounts (the on_auth_user_created trigger creates staff_profiles)
-- -----------------------------------------------------------------------------
with staff(id, email, full_name, role) as (
  values
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'owner@carrental.test',   'Youssef El Amrani', 'owner'),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'manager@carrental.test', 'Salma Bennani',     'manager'),
    ('a0000000-0000-4000-8000-000000000003'::uuid, 'agent@carrental.test',   'Karim Tazi',        'agent')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', s.id, 'authenticated', 'authenticated', s.email,
  extensions.crypt('CarRental-Dev-2026', extensions.gen_salt('bf')), now(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                     'staff_role', s.role, 'full_name', s.full_name),
  '{}'::jsonb, now(), now(), '', '', '', ''
from staff s;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@carrental.test';

update public.staff_profiles set phone = '+212661000001', preferred_locale = 'fr' where role = 'owner';
update public.staff_profiles set phone = '+212661000002', preferred_locale = 'ar' where role = 'manager';
update public.staff_profiles set phone = '+212661000003' where role = 'agent';

-- -----------------------------------------------------------------------------
-- Company
-- -----------------------------------------------------------------------------
insert into public.company_settings (
  company_name, phone, whatsapp_number, email, address, city, social_links, opening_hours,
  buffer_minutes, grace_minutes, min_rental_days, max_rental_days, min_notice_hours, default_deposit_mad
) values (
  'Atlas Drive', '+212522123456', '+212661123456', 'contact@atlasdrive.test',
  '{"fr": "123 Boulevard Zerktouni, Maârif, Casablanca", "ar": "123 شارع الزرقطوني، المعاريف، الدار البيضاء", "en": "123 Zerktouni Boulevard, Maarif, Casablanca"}',
  'Casablanca',
  '{"instagram": "https://instagram.com/atlasdrive.demo", "facebook": "https://facebook.com/atlasdrive.demo", "tiktok": "https://tiktok.com/@atlasdrive.demo"}',
  '{"mon_sat": "08:30-20:00", "sun": "10:00-18:00", "airport": "24/7 sur réservation"}',
  120, 59, 1, 90, 3, 5000
);

-- -----------------------------------------------------------------------------
-- Catalogue
-- -----------------------------------------------------------------------------
insert into public.vehicle_categories (slug, name, sort_order) values
  ('economy', '{"fr": "Économique", "ar": "اقتصادية", "en": "Economy"}', 1),
  ('compact', '{"fr": "Compacte", "ar": "مدمجة", "en": "Compact"}', 2),
  ('suv',     '{"fr": "SUV", "ar": "سيارات رباعية الدفع", "en": "SUV"}', 3),
  ('premium', '{"fr": "Premium", "ar": "فاخرة", "en": "Premium"}', 4),
  ('van',     '{"fr": "Monospace & Van", "ar": "عائلية وحافلات صغيرة", "en": "People carrier & Van"}', 5);

insert into public.locations (name, type, address, city, pickup_fee_mad, return_fee_mad, sort_order) values
  ('{"fr": "Agence Casablanca – Maârif", "ar": "وكالة الدار البيضاء – المعاريف", "en": "Casablanca Office – Maarif"}',
   'agency', '{"fr": "123 Bd Zerktouni, Casablanca", "ar": "123 شارع الزرقطوني، الدار البيضاء", "en": "123 Zerktouni Blvd, Casablanca"}',
   'Casablanca', 0, 0, 1),
  ('{"fr": "Aéroport Mohammed V (CMN)", "ar": "مطار محمد الخامس", "en": "Mohammed V Airport (CMN)"}',
   'airport', null, 'Casablanca', 150, 150, 2),
  ('{"fr": "Gare Casa-Voyageurs", "ar": "محطة الدار البيضاء المسافرين", "en": "Casa-Voyageurs Station"}',
   'train_station', null, 'Casablanca', 100, 100, 3),
  ('{"fr": "Livraison hôtel – Rabat", "ar": "التوصيل إلى الفندق – الرباط", "en": "Hotel delivery – Rabat"}',
   'hotel_delivery', null, 'Rabat', 350, 350, 4),
  ('{"fr": "Aéroport Marrakech-Ménara (RAK)", "ar": "مطار مراكش المنارة", "en": "Marrakech-Menara Airport (RAK)"}',
   'airport', null, 'Marrakech', 700, 700, 5);

insert into public.extras (code, name, description, price_mad, pricing, max_quantity, sort_order) values
  ('full_insurance', '{"fr": "Assurance tous risques", "ar": "تأمين شامل", "en": "Full insurance"}',
   '{"fr": "Franchise réduite à 0 MAD", "ar": "إعفاء كامل من التحمل", "en": "Zero excess"}', 120, 'per_day', 1, 1),
  ('child_seat', '{"fr": "Siège enfant", "ar": "مقعد الأطفال", "en": "Child seat"}', null, 40, 'per_day', 2, 2),
  ('additional_driver', '{"fr": "Conducteur supplémentaire", "ar": "سائق إضافي", "en": "Additional driver"}', null, 50, 'per_day', 2, 3),
  ('gps', '{"fr": "GPS", "ar": "جهاز تحديد المواقع", "en": "GPS"}', null, 30, 'per_day', 1, 4),
  ('wifi', '{"fr": "Wi-Fi 4G embarqué", "ar": "واي فاي 4G", "en": "4G Wi-Fi hotspot"}', null, 35, 'per_day', 1, 5),
  ('full_tank', '{"fr": "Plein de carburant", "ar": "خزان وقود ممتلئ", "en": "Full tank"}', null, 600, 'per_rental', 1, 6);

insert into public.duration_discounts (min_days, percent) values (7, 10), (15, 15), (30, 25);

-- Fleet: 30 vehicles typical of the Moroccan rental market
insert into public.vehicles (
  slug, category_id, brand, model, year, plate_number, color, transmission, fuel_type,
  seats, doors, luggage, mileage_km, base_daily_rate_mad, deposit_mad, min_driver_age,
  min_license_years, features, status, is_published, is_featured, sort_order, description
)
select
  x.slug, c.id, x.brand, x.model, x.year, x.plate, x.color, x.transmission::public.transmission,
  x.fuel::public.fuel_type, x.seats, x.doors, x.luggage, x.km, x.rate, x.deposit, x.min_age,
  x.min_license, x.features, x.status::public.vehicle_status, x.published, x.featured, x.ord,
  case c.slug
    when 'economy' then jsonb_build_object(
      'fr', x.brand || ' ' || x.model || ' : citadine économique et fiable, idéale pour la ville et les trajets quotidiens.',
      'ar', x.brand || ' ' || x.model || ': سيارة اقتصادية وموثوقة، مثالية للتنقل داخل المدينة.',
      'en', x.brand || ' ' || x.model || ': reliable, fuel-efficient city car, perfect for everyday trips.')
    when 'compact' then jsonb_build_object(
      'fr', x.brand || ' ' || x.model || ' : compacte confortable et bien équipée, parfaite pour la ville comme pour l''autoroute.',
      'ar', x.brand || ' ' || x.model || ': سيارة مدمجة مريحة ومجهزة جيداً، مناسبة للمدينة والطريق السيار.',
      'en', x.brand || ' ' || x.model || ': comfortable, well-equipped compact for city and motorway driving.')
    when 'suv' then jsonb_build_object(
      'fr', x.brand || ' ' || x.model || ' : SUV spacieux et robuste, idéal pour les familles et les routes de l''Atlas.',
      'ar', x.brand || ' ' || x.model || ': سيارة رباعية الدفع واسعة وقوية، مثالية للعائلات وطرق الأطلس.',
      'en', x.brand || ' ' || x.model || ': spacious, sturdy SUV, ideal for families and Atlas mountain roads.')
    when 'premium' then jsonb_build_object(
      'fr', x.brand || ' ' || x.model || ' : confort haut de gamme et finitions premium pour vos déplacements d''affaires.',
      'ar', x.brand || ' ' || x.model || ': راحة فاخرة وتشطيبات راقية لرحلات العمل.',
      'en', x.brand || ' ' || x.model || ': high-end comfort and premium finish for business travel.')
    else jsonb_build_object(
      'fr', x.brand || ' ' || x.model || ' : grand volume pour les groupes et les familles nombreuses.',
      'ar', x.brand || ' ' || x.model || ': مساحة كبيرة للمجموعات والعائلات الكبيرة.',
      'en', x.brand || ' ' || x.model || ': plenty of room for groups and large families.')
  end
from (values
  -- slug, category, brand, model, year, plate, color, gearbox, fuel, seats, doors, luggage, km, rate, deposit, min_age, min_license, features, status, published, featured, ord
  ('dacia-sandero-2024-1', 'economy', 'Dacia', 'Sandero', 2024, '12345-أ-1', 'Blanc', 'manual', 'diesel', 5, 5, 2, 18500, 250.00, 4000.00, 21, 2, array['ac','bluetooth','usb'], 'active', true, true, 1),
  ('dacia-sandero-2024-2', 'economy', 'Dacia', 'Sandero', 2024, '12346-أ-1', 'Gris', 'manual', 'diesel', 5, 5, 2, 22100, 250.00, 4000.00, 21, 2, array['ac','bluetooth','usb'], 'active', true, false, 2),
  ('dacia-logan-2023', 'economy', 'Dacia', 'Logan', 2023, '23456-ب-1', 'Blanc', 'manual', 'diesel', 5, 4, 3, 41000, 260.00, 4000.00, 21, 2, array['ac','bluetooth'], 'active', true, false, 3),
  ('dacia-logan-2024', 'economy', 'Dacia', 'Logan', 2024, '23457-ب-1', 'Noir', 'manual', 'diesel', 5, 4, 3, 15800, 270.00, 4000.00, 21, 2, array['ac','bluetooth','usb'], 'active', true, false, 4),
  ('hyundai-i10-2024', 'economy', 'Hyundai', 'i10', 2024, '34567-د-1', 'Rouge', 'manual', 'petrol', 4, 5, 1, 12000, 220.00, 3000.00, 21, 1, array['ac','bluetooth'], 'active', true, false, 5),
  ('kia-picanto-2024', 'economy', 'Kia', 'Picanto', 2024, '34568-د-1', 'Bleu', 'automatic', 'petrol', 4, 5, 1, 9800, 260.00, 3000.00, 21, 1, array['ac','bluetooth','carplay'], 'active', true, false, 6),
  ('fiat-500-2023', 'economy', 'Fiat', '500', 2023, '34569-د-1', 'Blanc', 'manual', 'petrol', 4, 3, 1, 30200, 240.00, 3000.00, 21, 1, array['ac','bluetooth'], 'active', true, false, 7),
  ('renault-clio-5-2024-1', 'compact', 'Renault', 'Clio 5', 2024, '45678-ه-1', 'Gris', 'manual', 'diesel', 5, 5, 2, 16000, 300.00, 5000.00, 21, 2, array['ac','bluetooth','carplay','gps'], 'active', true, true, 8),
  ('renault-clio-5-2024-2', 'compact', 'Renault', 'Clio 5', 2024, '45679-ه-1', 'Blanc', 'automatic', 'petrol', 5, 5, 2, 11000, 350.00, 5000.00, 21, 2, array['ac','bluetooth','carplay','gps'], 'active', true, false, 9),
  ('peugeot-208-2024', 'compact', 'Peugeot', '208', 2024, '56789-و-1', 'Noir', 'automatic', 'petrol', 5, 5, 2, 14500, 350.00, 5000.00, 21, 2, array['ac','bluetooth','carplay'], 'active', true, true, 10),
  ('peugeot-208-2023', 'compact', 'Peugeot', '208', 2023, '56780-و-1', 'Bleu', 'manual', 'diesel', 5, 5, 2, 38000, 320.00, 5000.00, 21, 2, array['ac','bluetooth'], 'active', true, false, 11),
  ('hyundai-accent-2024', 'compact', 'Hyundai', 'Accent', 2024, '67890-ط-1', 'Argent', 'automatic', 'petrol', 5, 4, 3, 20000, 330.00, 5000.00, 21, 2, array['ac','bluetooth','camera'], 'active', true, false, 12),
  ('toyota-yaris-hybrid-2024', 'compact', 'Toyota', 'Yaris Hybrid', 2024, '67891-ط-1', 'Blanc', 'automatic', 'hybrid', 5, 5, 2, 8900, 380.00, 5000.00, 21, 2, array['ac','bluetooth','carplay','camera'], 'active', true, false, 13),
  ('seat-ibiza-2023', 'compact', 'Seat', 'Ibiza', 2023, '67892-ط-1', 'Rouge', 'manual', 'petrol', 5, 5, 2, 33000, 310.00, 5000.00, 21, 2, array['ac','bluetooth'], 'maintenance', true, false, 14),
  ('dacia-duster-2024-1', 'suv', 'Dacia', 'Duster', 2024, '78901-أ-6', 'Orange', 'manual', 'diesel', 5, 5, 3, 21000, 400.00, 6000.00, 23, 2, array['ac','bluetooth','4x4'], 'active', true, true, 15),
  ('dacia-duster-2024-2', 'suv', 'Dacia', 'Duster', 2024, '78902-أ-6', 'Gris', 'automatic', 'diesel', 5, 5, 3, 17500, 450.00, 6000.00, 23, 2, array['ac','bluetooth','camera'], 'active', true, false, 16),
  ('peugeot-2008-2024', 'suv', 'Peugeot', '2008', 2024, '78903-أ-6', 'Blanc', 'automatic', 'diesel', 5, 5, 3, 19000, 480.00, 7000.00, 23, 2, array['ac','bluetooth','carplay','camera'], 'active', true, false, 17),
  ('peugeot-3008-2024', 'suv', 'Peugeot', '3008', 2024, '89012-ب-6', 'Noir', 'automatic', 'diesel', 5, 5, 4, 23000, 650.00, 8000.00, 25, 3, array['ac','bluetooth','carplay','camera','gps'], 'active', true, true, 18),
  ('hyundai-tucson-2024', 'suv', 'Hyundai', 'Tucson', 2024, '89013-ب-6', 'Gris', 'automatic', 'diesel', 5, 5, 4, 15000, 700.00, 8000.00, 25, 3, array['ac','bluetooth','carplay','camera','gps'], 'active', true, false, 19),
  ('kia-sportage-2024', 'suv', 'Kia', 'Sportage', 2024, '89014-ب-6', 'Blanc', 'automatic', 'hybrid', 5, 5, 4, 12000, 750.00, 8000.00, 25, 3, array['ac','bluetooth','carplay','camera','gps'], 'active', true, false, 20),
  ('vw-t-roc-2023', 'suv', 'Volkswagen', 'T-Roc', 2023, '89015-ب-6', 'Bleu', 'automatic', 'petrol', 5, 5, 3, 36000, 600.00, 8000.00, 25, 3, array['ac','bluetooth','carplay'], 'active', true, false, 21),
  ('toyota-rav4-hybrid-2024', 'suv', 'Toyota', 'RAV4 Hybrid', 2024, '89016-ب-6', 'Argent', 'automatic', 'hybrid', 5, 5, 4, 9000, 850.00, 10000.00, 25, 3, array['ac','bluetooth','carplay','camera','4x4'], 'active', true, false, 22),
  ('mercedes-c-class-2024', 'premium', 'Mercedes-Benz', 'Classe C', 2024, '90123-د-6', 'Noir', 'automatic', 'diesel', 5, 4, 3, 14000, 1300.00, 15000.00, 25, 3, array['ac','bluetooth','carplay','camera','gps','leather'], 'active', true, true, 23),
  ('bmw-serie-3-2023', 'premium', 'BMW', 'Série 3', 2023, '90124-د-6', 'Blanc', 'automatic', 'diesel', 5, 4, 3, 29000, 1200.00, 15000.00, 25, 3, array['ac','bluetooth','carplay','camera','gps','leather'], 'active', true, false, 24),
  ('range-rover-evoque-2024', 'premium', 'Land Rover', 'Range Rover Evoque', 2024, '90125-د-6', 'Gris', 'automatic', 'diesel', 5, 5, 3, 16000, 1500.00, 20000.00, 25, 3, array['ac','bluetooth','carplay','camera','gps','leather','4x4'], 'active', true, false, 25),
  ('vw-touareg-2023', 'premium', 'Volkswagen', 'Touareg', 2023, '90126-د-6', 'Noir', 'automatic', 'diesel', 5, 5, 4, 41000, 1800.00, 25000.00, 25, 5, array['ac','bluetooth','carplay','camera','gps','leather','4x4'], 'active', false, false, 26),
  ('dacia-lodgy-2023', 'van', 'Dacia', 'Lodgy', 2023, '01234-ه-6', 'Blanc', 'manual', 'diesel', 7, 5, 3, 52000, 450.00, 6000.00, 23, 2, array['ac','bluetooth'], 'active', true, false, 27),
  ('citroen-berlingo-2024', 'van', 'Citroën', 'Berlingo', 2024, '01235-ه-6', 'Gris', 'manual', 'diesel', 5, 5, 5, 20000, 500.00, 6000.00, 23, 2, array['ac','bluetooth'], 'active', true, false, 28),
  ('renault-trafic-2023', 'van', 'Renault', 'Trafic 9 places', 2023, '01236-ه-6', 'Blanc', 'manual', 'diesel', 9, 4, 6, 64000, 900.00, 10000.00, 25, 3, array['ac','bluetooth'], 'active', true, false, 29),
  ('mercedes-vito-2024', 'van', 'Mercedes-Benz', 'Vito Tourer', 2024, '01237-ه-6', 'Noir', 'automatic', 'diesel', 8, 4, 6, 25000, 1200.00, 15000.00, 25, 3, array['ac','bluetooth','carplay','camera'], 'active', true, false, 30)
) as x(slug, category, brand, model, year, plate, color, transmission, fuel, seats, doors, luggage, km, rate, deposit, min_age, min_license, features, status, published, featured, ord)
join public.vehicle_categories c on c.slug = x.category;

-- Seasons: summer (+25% / +35% SUV & van) and end-of-year holidays (+20%)
insert into public.seasonal_rates (category_id, name, period, adjustment_percent, min_days)
select c.id, s.name,
       daterange(make_date(y.year, s.from_month, s.from_day), make_date(y.year + s.year_shift, s.to_month, s.to_day), '[)'),
       case when c.slug in ('suv', 'van') and s.name like 'Été%' then 35 else s.pct end,
       s.min_days
from public.vehicle_categories c
cross join (values (extract(year from now())::int), (extract(year from now())::int + 1)) as y(year)
cross join (values
  ('Été (haute saison)', 7, 1, 9, 1, 0, 25.0, 3),
  ('Fêtes de fin d''année', 12, 20, 1, 4, 1, 20.0, 2)
) as s(name, from_month, from_day, to_month, to_day, year_shift, pct, min_days);

-- -----------------------------------------------------------------------------
-- Customers (Moroccan residents, MRE and foreign tourists)
-- -----------------------------------------------------------------------------
insert into public.customers (full_name, phone, email, whatsapp, date_of_birth, nationality,
  id_document_type, id_document_number, driver_license_number, license_issued_on, city,
  preferred_locale, consent_at)
select x.name, x.phone, x.email, x.phone, x.dob::date, x.nat,
  x.doc::public.document_type, x.doc_no, x.lic, x.lic_on::date, x.city, x.locale, now()
from (values
  ('Mohamed Alaoui', '+212661234501', 'm.alaoui@example.ma', '1985-03-12', 'MA', 'national_id', 'BE123456', 'L-11-2005-1001', '2005-06-01', 'Casablanca', 'fr'),
  ('Fatima Zahra Idrissi', '+212662234502', 'fz.idrissi@example.ma', '1992-07-25', 'MA', 'national_id', 'BK223344', 'L-12-2012-1002', '2012-09-15', 'Rabat', 'ar'),
  ('Hamza Berrada', '+212663234503', 'hamza.berrada@example.ma', '1990-01-30', 'MA', 'national_id', 'BH998877', 'L-13-2010-1003', '2010-03-20', 'Casablanca', 'fr'),
  ('Khadija Chraibi', '+212664234504', null, '1988-11-02', 'MA', 'national_id', 'BJ456789', 'L-14-2009-1004', '2009-12-01', 'Mohammedia', 'ar'),
  ('Omar Benjelloun', '+212665234505', 'omar.bj@example.ma', '1979-05-19', 'MA', 'national_id', 'BE765432', 'L-15-1999-1005', '1999-08-10', 'Casablanca', 'fr'),
  ('Nadia El Fassi', '+212666234506', 'nadia.elfassi@example.ma', '1995-09-09', 'MA', 'national_id', 'BK112233', 'L-16-2016-1006', '2016-04-04', 'Fès', 'fr'),
  ('Rachid Ouazzani', '+212667234507', null, '1983-02-14', 'MA', 'national_id', 'BH334455', 'L-17-2004-1007', '2004-05-05', 'Casablanca', 'ar'),
  ('Imane Tahiri', '+212668234508', 'imane.tahiri@example.ma', '1997-12-21', 'MA', 'national_id', 'BJ667788', 'L-18-2018-1008', '2018-07-07', 'Marrakech', 'fr'),
  ('Youssef Lahlou', '+212669234509', 'y.lahlou@example.ma', '1991-04-04', 'MA', 'national_id', 'BE909090', 'L-19-2011-1009', '2011-10-10', 'Casablanca', 'fr'),
  ('Sara Benkirane', '+212670234510', 'sara.benkirane@example.ma', '1993-06-17', 'MA', 'national_id', 'BK010203', 'L-20-2014-1010', '2014-01-15', 'Rabat', 'en'),
  ('Anas Mernissi', '+212671234511', null, '1999-10-01', 'MA', 'national_id', 'BH040506', 'L-21-2019-1011', '2019-11-11', 'Kénitra', 'ar'),
  ('Salma Kettani', '+212672234512', 'salma.k@example.ma', '1987-08-08', 'MA', 'national_id', 'BJ070809', 'L-22-2008-1012', '2008-02-02', 'Casablanca', 'fr'),
  ('Mehdi Squalli', '+212673234513', 'mehdi.squalli@example.ma', '1984-03-03', 'MA', 'national_id', 'BE101112', 'L-23-2006-1013', '2006-06-06', 'Tanger', 'fr'),
  ('Hajar Amrani', '+212674234514', null, '1996-05-27', 'MA', 'national_id', 'BK131415', 'L-24-2017-1014', '2017-03-03', 'Casablanca', 'ar'),
  ('Ayoub Filali', '+212675234515', 'ayoub.filali@example.ma', '1994-02-11', 'MA', 'national_id', 'BH161718', 'L-25-2015-1015', '2015-09-09', 'El Jadida', 'fr'),
  ('Zineb Sefrioui', '+212676234516', 'zineb.s@example.ma', '1989-12-12', 'MA', 'national_id', 'BJ192021', 'L-26-2010-1016', '2010-12-12', 'Casablanca', 'fr'),
  ('Karim Bennis (MRE)', '+33612345617', 'karim.bennis@example.fr', '1986-07-07', 'FR', 'passport', '19FR45617', 'FR-2005-1017', '2005-07-20', 'Lyon', 'fr'),
  ('Leila Haddad (MRE)', '+33612345618', 'leila.haddad@example.fr', '1990-09-23', 'FR', 'passport', '20FR45618', 'FR-2009-1018', '2009-10-01', 'Paris', 'fr'),
  ('Said Ait Ouarab (MRE)', '+32470123419', 'said.aitouarab@example.be', '1982-01-15', 'BE', 'passport', 'EP1234519', 'BE-2001-1019', '2001-05-05', 'Bruxelles', 'fr'),
  ('Nabil Zerouali (MRE)', '+31612345620', 'nabil.z@example.nl', '1991-03-28', 'NL', 'passport', 'NP1234520', 'NL-2010-1020', '2010-06-06', 'Amsterdam', 'en'),
  ('Ilham Bouzid (MRE)', '+34612345621', 'ilham.bouzid@example.es', '1988-04-30', 'ES', 'passport', 'PAA123421', 'ES-2008-1021', '2008-09-09', 'Madrid', 'fr'),
  ('Pierre Martin', '+33623456722', 'pierre.martin@example.fr', '1975-10-10', 'FR', 'passport', '18FR56722', 'FR-1994-1022', '1994-03-01', 'Bordeaux', 'fr'),
  ('Claire Dubois', '+33623456723', 'claire.dubois@example.fr', '1983-06-06', 'FR', 'passport', '21FR56723', 'FR-2002-1023', '2002-08-08', 'Nantes', 'fr'),
  ('James Wilson', '+447700900124', 'james.wilson@example.co.uk', '1980-12-01', 'GB', 'passport', '533112424', 'GB-1999-1024', '1999-01-01', 'London', 'en'),
  ('Emma Thompson', '+447700900125', 'emma.t@example.co.uk', '1992-02-02', 'GB', 'passport', '533112425', 'GB-2011-1025', '2011-04-04', 'Manchester', 'en'),
  ('Carlos García', '+34623456726', 'carlos.garcia@example.es', '1987-09-17', 'ES', 'passport', 'PAB223426', 'ES-2006-1026', '2006-11-11', 'Sevilla', 'en'),
  ('Lucía Fernández', '+34623456727', 'lucia.f@example.es', '1995-11-25', 'ES', 'passport', 'PAC323427', 'ES-2015-1027', '2015-02-02', 'Málaga', 'en'),
  ('Marco Rossi', '+393471234528', 'marco.rossi@example.it', '1984-08-14', 'IT', 'passport', 'YA1234528', 'IT-2003-1028', '2003-05-05', 'Milano', 'en'),
  ('Hannah Müller', '+491511234529', 'hannah.mueller@example.de', '1990-05-05', 'DE', 'passport', 'C01X12529', 'DE-2008-1029', '2008-06-06', 'Berlin', 'en'),
  ('Ahmed Al Mansouri', '+971501234530', 'ahmed.almansouri@example.ae', '1978-03-21', 'AE', 'passport', 'A12345630', 'AE-1998-1030', '1998-07-07', 'Dubai', 'ar'),
  ('Abdellah Naciri', '+212677234531', null, '1970-01-20', 'MA', 'national_id', 'BE222431', 'L-31-1992-1031', '1992-04-04', 'Casablanca', 'ar'),
  ('Houda Saadi', '+212678234532', 'houda.saadi@example.ma', '1998-08-18', 'MA', 'national_id', 'BK252632', 'L-32-2020-1032', '2020-01-20', 'Settat', 'fr'),
  ('Tarik Zniber', '+212679234533', 'tarik.zniber@example.ma', '1981-11-11', 'MA', 'national_id', 'BH272833', 'L-33-2001-1033', '2001-12-12', 'Casablanca', 'fr'),
  ('Meryem Alami', '+212680234534', 'meryem.alami@example.ma', '1993-03-30', 'MA', 'national_id', 'BJ293034', 'L-34-2013-1034', '2013-05-05', 'Agadir', 'fr'),
  ('Driss Guessous', '+212681234535', null, '1976-07-04', 'MA', 'national_id', 'BE313235', 'L-35-1996-1035', '1996-09-09', 'Casablanca', 'ar'),
  ('Asmae Rami', '+212682234536', 'asmae.rami@example.ma', '2000-02-29', 'MA', 'national_id', 'BK333436', 'L-36-2021-1036', '2021-03-03', 'Casablanca', 'fr'),
  ('Othmane Belkadi', '+212683234537', 'othmane.b@example.ma', '1989-10-10', 'MA', 'national_id', 'BH353637', 'L-37-2009-1037', '2009-11-11', 'Rabat', 'fr'),
  ('Ghita Lamrani', '+212684234538', 'ghita.lamrani@example.ma', '1996-01-01', 'MA', 'national_id', 'BJ373839', 'L-38-2016-1038', '2016-02-02', 'Casablanca', 'en'),
  ('Soufiane Amraoui', '+212685234539', null, '1992-12-31', 'MA', 'national_id', 'BE394041', 'L-39-2012-1039', '2012-03-03', 'Berrechid', 'ar'),
  ('Kenza Bouhlal', '+212686234540', 'kenza.bouhlal@example.ma', '1994-04-14', 'MA', 'national_id', 'BK414243', 'L-40-2014-1040', '2014-06-06', 'Casablanca', 'fr')
) as x(name, phone, email, dob, nat, doc, doc_no, lic, lic_on, city, locale);

update public.customers
  set is_blacklisted = true, blacklist_reason = 'Véhicule rendu avec dommages non déclarés (2025).'
  where phone = '+212681234535';
update public.customers
  set notes = 'Client fidèle — préfère les SUV automatiques. Livraison à l''aéroport.'
  where phone = '+33612345617';

-- -----------------------------------------------------------------------------
-- Reservations: realistic history and pipeline, generated per vehicle.
-- Past → mostly completed (some cancelled / no-show); ongoing → active;
-- future → confirmed or pending; plus a few competing pending requests.
-- -----------------------------------------------------------------------------
do $$
declare
  v            record;
  r            public.reservations;
  v_quote      jsonb;
  v_t          timestamptz;
  v_start      timestamptz;
  v_end        timestamptz;
  v_status     public.reservation_status;
  v_customer   uuid;
  v_rival      uuid;
  v_pickup     uuid;
  v_return     uuid;
  v_extras     jsonb;
  v_owner      uuid := 'a0000000-0000-4000-8000-000000000001';
  v_agent      uuid := 'a0000000-0000-4000-8000-000000000003';
  v_agency     uuid := (select id from public.locations where type = 'agency' limit 1);
  v_airport    uuid := (select id from public.locations where type = 'airport' and city = 'Casablanca');
  v_station    uuid := (select id from public.locations where type = 'train_station');
  v_insurance  uuid := (select id from public.extras where code = 'full_insurance');
  v_child_seat uuid := (select id from public.extras where code = 'child_seat');
  v_gps        uuid := (select id from public.extras where code = 'gps');
  v_roll       double precision;
  v_sources    public.reservation_source[] := array['website','website','website','whatsapp','whatsapp','phone','walk_in'];
  v_messages   text[] := array[
    null, null, null,
    'Arrivée par le vol AT205, merci de prévoir la voiture au parking P1.',
    'Est-il possible d''avoir un siège bébé ?',
    'نحتاج السيارة في الصباح الباكر من فضلكم',
    'Could you deliver the car to our hotel?',
    'Je règlerai en espèces à la remise des clés.'
  ];
begin
  perform setseed(0.42);

  for v in
    select id from public.vehicles
    where is_published and status = 'active' and deleted_at is null
    order by sort_order
  loop
    v_t := date_trunc('day', now()) - interval '50 days' + make_interval(hours => 9 + floor(random() * 4)::int);

    while v_t < now() + interval '75 days' loop
      v_start := v_t + make_interval(days => floor(random() * 6)::int, hours => floor(random() * 3)::int);
      v_end := v_start + make_interval(days => 2 + floor(random() * 9)::int);

      select id into v_customer from public.customers where not is_blacklisted order by random() limit 1;
      v_roll := random();
      v_pickup := case when v_roll < 0.55 then v_agency when v_roll < 0.9 then v_airport else v_station end;
      v_return := case when random() < 0.85 then v_pickup else v_agency end;
      v_extras := '[]'::jsonb;
      if random() < 0.35 then v_extras := v_extras || jsonb_build_object('extra_id', v_insurance, 'quantity', 1); end if;
      if random() < 0.15 then v_extras := v_extras || jsonb_build_object('extra_id', v_child_seat, 'quantity', 1); end if;
      if random() < 0.10 then v_extras := v_extras || jsonb_build_object('extra_id', v_gps, 'quantity', 1); end if;

      v_quote := public.quote_reservation(v.id, v_start, v_end, v_pickup, v_return, v_extras);

      v_roll := random();
      v_status := case
        when v_end < now() then
          case when v_roll < 0.86 then 'completed' when v_roll < 0.94 then 'cancelled' else 'no_show' end
        when v_start <= now() then 'active'
        -- Requests are handled quickly: only near-term ones are still pending.
        when v_start < now() + interval '14 days' and v_roll >= 0.75 then 'pending'
        else 'confirmed'
      end::public.reservation_status;

      r := private.insert_reservation(
        v_customer, v_quote, v_pickup, v_return,
        v_sources[1 + floor(random() * array_length(v_sources, 1))::int],
        (select preferred_locale from public.customers where id = v_customer),
        v_messages[1 + floor(random() * array_length(v_messages, 1))::int],
        case when v_pickup = v_airport then 'AT' || (200 + floor(random() * 700)::int)::text end,
        null, null
      );
      update public.reservations
        set created_at = least(v_start - interval '3 days', now()) - make_interval(days => floor(random() * 20)::int)
        where id = r.id;

      if v_status <> 'pending' then
        update public.reservations set
          status = v_status,
          decided_by = case when random() < 0.5 then v_owner else v_agent end,
          decided_at = least(v_start - interval '2 days', now()),
          picked_up_at = case when v_status in ('active', 'completed') then v_start end,
          returned_at = case when v_status = 'completed' then v_end end
        where id = r.id;

        insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, created_at)
        values (r.id, 'pending', 'confirmed', v_agent, least(v_start - interval '2 days', now()));

        if v_status in ('cancelled', 'no_show') then
          insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, created_at)
          values (r.id, 'confirmed', v_status, v_agent, least(v_start, now()));
        end if;
        if v_status in ('active', 'completed') then
          insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, created_at)
          values (r.id, 'confirmed', 'active', v_agent, v_start);
        end if;
        if v_status = 'completed' then
          insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, created_at)
          values (r.id, 'active', 'completed', v_agent, v_end);
        end if;

        if v_status in ('confirmed', 'active', 'completed') then
          insert into public.availability_blocks (vehicle_id, period, kind, reservation_id, created_by)
          values (v.id, private.block_period(v_start, v_end), 'reservation', r.id, v_agent);
        end if;

        -- A competing website request for a booked future slot (does not block)
        if v_status = 'confirmed' and v_start < now() + interval '21 days' and random() < 0.15 then
          select id into v_rival from public.customers
            where id <> v_customer and not is_blacklisted order by random() limit 1;
          perform private.insert_reservation(
            v_rival,
            public.quote_reservation(v.id, v_start + interval '1 day', v_end + interval '1 day', v_agency, v_agency, '[]'),
            v_agency, v_agency, 'website', 'fr', 'Disponible à ces dates ?', null, null, null
          );
        end if;
      end if;

      v_t := v_end + interval '3 hours';
    end loop;
  end loop;

  -- Maintenance block for the vehicle in the workshop
  insert into public.availability_blocks (vehicle_id, period, kind, note, created_by)
  select id, tstzrange(date_trunc('day', now()) - interval '2 days', date_trunc('day', now()) + interval '4 days', '[)'),
         'maintenance', 'Révision 30 000 km + changement plaquettes', v_owner
  from public.vehicles where slug = 'seat-ibiza-2023';

  -- Payments for completed rentals
  insert into public.payments (reservation_id, kind, method, amount_mad, received_at, recorded_by)
  select res.id, 'rental', (array['cash','card','transfer']::public.payment_method[])[1 + floor(random() * 3)::int],
         res.total_mad, res.picked_up_at, v_agent
  from public.reservations res where res.status in ('completed', 'active');
end $$;

-- Re-enable auditing
do $$
declare t text;
begin
  foreach t in array array['staff_profiles','company_settings','vehicle_categories','locations',
    'vehicles','vehicle_images','seasonal_rates','duration_discounts','extras','customers',
    'customer_documents','reservations','availability_blocks','payments'] loop
    execute format('alter table public.%I enable trigger audit_row_change', t);
  end loop;
end $$;
