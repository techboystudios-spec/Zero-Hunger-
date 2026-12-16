-- Zero Hunger (FoodBridge concept) - Supabase/PostgreSQL schema
-- Run this in Supabase SQL Editor (or via psql) before rls_policies.sql and seed.sql.
-- Uses Supabase Auth (auth.users) for identity.

create extension if not exists pgcrypto;

-- Enums
do $$ begin
  create type public.user_role as enum ('admin','donor','receiver');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.verification_status as enum ('pending','approved','rejected','suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.donation_status as enum ('available','reserved','partially_reserved','completed','expired','withdrawn');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.request_status as enum ('pending','approved','rejected','ready_for_collection','collected','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum ('info','request','approval','rejection','expiry','collection','system');
exception when duplicate_object then null; end $$;

-- Profiles (linked to Supabase Auth user)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  full_name text not null,
  email text not null unique,
  phone text,
  city text,
  address text,
  avatar_url text,
  is_verified boolean not null default false,
  verification_status public.verification_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Donor details
create table if not exists public.donors (
  id uuid primary key references public.profiles(id) on delete cascade,
  business_name text not null,
  owner_name text,
  business_category text not null,
  business_description text,
  verification_document_url text,
  created_at timestamptz not null default now()
);

-- Receiver details
create table if not exists public.receivers (
  id uuid primary key references public.profiles(id) on delete cascade,
  organization_name text not null,
  contact_person text,
  receiver_type text not null, -- NGO, orphanage, community_kitchen, individual, etc.
  description text,
  verification_document_url text,
  people_served integer,
  created_at timestamptz not null default now()
);

-- Donations
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.donors(id) on delete cascade,
  food_name text not null,
  category text not null,
  description text,
  quantity numeric(10,2) not null check (quantity > 0),
  remaining_quantity numeric(10,2) not null check (remaining_quantity >= 0),
  quantity_unit text not null default 'servings',
  preparation_time timestamptz,
  safe_collection_deadline timestamptz not null,
  pickup_address text not null,
  city text not null,
  image_url text,
  allergen_information text,
  storage_requirements text,
  is_vegetarian boolean not null default false,
  food_safety_confirmed boolean not null default false,
  status public.donation_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint donations_remaining_lte_quantity check (remaining_quantity <= quantity),
  constraint donations_deadline_after_prep check (preparation_time is null or safe_collection_deadline > preparation_time)
);

-- Donation requests
create table if not exists public.donation_requests (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations(id) on delete cascade,
  receiver_id uuid not null references public.receivers(id) on delete cascade,
  requested_quantity numeric(10,2) not null check (requested_quantity > 0),
  preferred_collection_time timestamptz,
  message text,
  status public.request_status not null default 'pending',
  approved_quantity numeric(10,2),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Collections / distribution confirmations
create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.donation_requests(id) on delete cascade,
  donation_id uuid not null references public.donations(id) on delete cascade,
  donor_id uuid not null references public.donors(id) on delete cascade,
  receiver_id uuid not null references public.receivers(id) on delete cascade,
  collected_quantity numeric(10,2) not null check (collected_quantity > 0),
  collected_at timestamptz not null default now(),
  confirmed_by_donor boolean not null default false,
  confirmed_by_receiver boolean not null default false,
  notes text
);

-- Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type public.notification_type not null default 'info',
  is_read boolean not null default false,
  related_donation_id uuid references public.donations(id) on delete set null,
  related_request_id uuid references public.donation_requests(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Activity logs (admin/audit)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role public.user_role,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_city on public.profiles(city);
create index if not exists idx_donations_donor on public.donations(donor_id);
create index if not exists idx_donations_status on public.donations(status);
create index if not exists idx_donations_city on public.donations(city);
create index if not exists idx_donations_deadline on public.donations(safe_collection_deadline);
create index if not exists idx_donations_category on public.donations(category);
create index if not exists idx_requests_donation on public.donation_requests(donation_id);
create index if not exists idx_requests_receiver on public.donation_requests(receiver_id);
create index if not exists idx_requests_status on public.donation_requests(status);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read);
create index if not exists idx_activity_created on public.activity_logs(created_at desc);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_donations_updated_at on public.donations;
create trigger trg_donations_updated_at before update on public.donations
for each row execute function public.set_updated_at();

drop trigger if exists trg_requests_updated_at on public.donation_requests;
create trigger trg_requests_updated_at before update on public.donation_requests
for each row execute function public.set_updated_at();

-- Auto-expire donations past deadline (can be called by cron/pg_cron or manually)
create or replace function public.expire_old_donations()
returns integer as $$
declare
  affected integer;
begin
  update public.donations
  set status = 'expired', updated_at = now()
  where status in ('available','partially_reserved')
    and safe_collection_deadline < now()
    and remaining_quantity > 0;
  get diagnostics affected = row_count;
  return affected;
end;
$$ language plpgsql security definer;

-- Atomic reservation: prevents over-reserving under concurrency.
-- Approves a request and reserves quantity in one transaction.
create or replace function public.approve_donation_request(
  p_request_id uuid,
  p_actor_id uuid,
  p_approved_quantity numeric default null
)
returns jsonb as $$
declare
  v_req public.donation_requests%rowtype;
  v_donation public.donations%rowtype;
  v_qty numeric(10,2);
  v_remaining numeric(10,2);
begin
  select * into v_req from public.donation_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Only pending requests can be approved';
  end if;

  select * into v_donation from public.donations where id = v_req.donation_id for update;
  if not found then
    raise exception 'Donation not found';
  end if;
  if v_donation.donor_id <> p_actor_id then
    raise exception 'Only the owning donor can approve this request';
  end if;
  if v_donation.status in ('expired','withdrawn','completed') then
    raise exception 'Donation is not available';
  end if;
  if v_donation.safe_collection_deadline < now() then
    update public.donations set status = 'expired' where id = v_donation.id;
    raise exception 'Donation has expired';
  end if;

  v_qty := coalesce(p_approved_quantity, v_req.requested_quantity);
  if v_qty <= 0 then raise exception 'Approved quantity must be positive'; end if;
  if v_qty > v_req.requested_quantity then raise exception 'Approved quantity cannot exceed requested quantity'; end if;
  if v_qty > v_donation.remaining_quantity then raise exception 'Not enough quantity available'; end if;

  v_remaining := v_donation.remaining_quantity - v_qty;

  update public.donation_requests
  set status = 'approved', approved_quantity = v_qty, updated_at = now()
  where id = p_request_id;

  update public.donations
  set remaining_quantity = v_remaining,
      status = case when v_remaining = 0 then 'reserved' else 'partially_reserved' end,
      updated_at = now()
  where id = v_donation.id;

  insert into public.notifications(user_id, title, message, type, related_donation_id, related_request_id)
  values (v_req.receiver_id, 'Request approved', 'Your food request was approved. Please collect it on time.', 'approval', v_donation.id, v_req.id);

  insert into public.activity_logs(actor_id, actor_role, action, entity_type, entity_id, details)
  values (p_actor_id, 'donor', 'approve_request', 'donation_request', p_request_id,
    jsonb_build_object('donation_id', v_donation.id, 'approved_quantity', v_qty, 'remaining_quantity', v_remaining));

  return jsonb_build_object('request_id', p_request_id, 'status', 'approved', 'approved_quantity', v_qty, 'remaining_quantity', v_remaining);
end;
$$ language plpgsql security definer;

-- Atomic collection confirmation: marks request collected and completes donation when empty.
create or replace function public.confirm_collection(
  p_request_id uuid,
  p_actor_id uuid
)
returns jsonb as $$
declare
  v_req public.donation_requests%rowtype;
  v_donation public.donations%rowtype;
  v_qty numeric(10,2);
begin
  select * into v_req from public.donation_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found'; end if;
  if v_req.status not in ('approved','ready_for_collection') then
    raise exception 'Request must be approved before collection confirmation';
  end if;
  if v_req.receiver_id <> p_actor_id and not exists (
    select 1 from public.donations d where d.id = v_req.donation_id and d.donor_id = p_actor_id
  ) then
    raise exception 'Not authorized to confirm this collection';
  end if;

  select * into v_donation from public.donations where id = v_req.donation_id for update;
  v_qty := coalesce(v_req.approved_quantity, v_req.requested_quantity);

  update public.donation_requests set status = 'collected', updated_at = now() where id = p_request_id;

  insert into public.collections(request_id, donation_id, donor_id, receiver_id, collected_quantity, confirmed_by_donor, confirmed_by_receiver)
  values (p_request_id, v_donation.id, v_donation.donor_id, v_req.receiver_id, v_qty,
    (v_donation.donor_id = p_actor_id), (v_req.receiver_id = p_actor_id))
  on conflict (request_id) do update
    set confirmed_by_donor = public.collections.confirmed_by_donor or (v_donation.donor_id = p_actor_id),
        confirmed_by_receiver = public.collections.confirmed_by_receiver or (v_req.receiver_id = p_actor_id);

  -- if no remaining quantity and no other approved pending-collection requests, mark completed
  if v_donation.remaining_quantity <= 0 and not exists (
    select 1 from public.donation_requests r
    where r.donation_id = v_donation.id and r.status in ('approved','ready_for_collection')
  ) then
    update public.donations set status = 'completed', updated_at = now() where id = v_donation.id;
  end if;

  insert into public.notifications(user_id, title, message, type, related_donation_id, related_request_id)
  values (v_donation.donor_id, 'Collection confirmed', 'A receiver confirmed collection of donated food.', 'collection', v_donation.id, v_req.id);

  insert into public.activity_logs(actor_id, action, entity_type, entity_id, details)
  values (p_actor_id, 'confirm_collection', 'donation_request', p_request_id, jsonb_build_object('donation_id', v_donation.id, 'quantity', v_qty));

  return jsonb_build_object('request_id', p_request_id, 'status', 'collected', 'collected_quantity', v_qty);
end;
$$ language plpgsql security definer;

-- ---------------------------------------------------------------------------
-- Compatibility / frontend-contract additions (idempotent)
-- Safe to run after the base schema. Keeps original table names working.
-- ---------------------------------------------------------------------------

-- Rich donor form fields (nullable so old rows remain valid).
alter table public.donations add column if not exists food_condition text;
alter table public.donations add column if not exists pickup_time timestamptz;
alter table public.donations add column if not exists instructions text;

-- Prevent public self-registration/assignment as admin at DB level.
-- (Service-role/admin SQL workflows can still set admin via controlled migrations.)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_not_admin') then
    alter table public.profiles
      add constraint profiles_role_not_admin check (role in ('donor','receiver','admin'));
  end if;
end $$;

-- Guard: non-admin actors cannot elevate themselves to admin through normal updates.
-- This is enforced by RLS policies below; keep role values constrained here.
comment on column public.profiles.role is 'Application role. Admin must not be self-assigned from public clients; enforce via RLS/backend.';

-- Donation categories (simple compatibility table for UI filters/forms).
create table if not exists public.donation_categories (
  id bigserial primary key,
  name text not null unique,
  created_at timestamptz not null default now()
);
insert into public.donation_categories(name) values
  ('Cooked meals'), ('Bakery products'), ('Fruits'), ('Vegetables'), ('Dairy products'), ('Packaged food'), ('Grains'), ('Other')
on conflict (name) do nothing;

-- Organizations (lightweight compatibility table; maps to existing donor/receiver org names).
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete cascade,
  name text not null,
  type text,
  city text,
  created_at timestamptz not null default now()
);

-- Compatibility view name requested by product/frontend.
create or replace view public.food_requests as
select
  r.id,
  r.donation_id,
  r.receiver_id,
  r.requested_quantity,
  r.preferred_collection_time,
  r.message,
  r.status,
  r.approved_quantity,
  r.rejection_reason,
  r.created_at,
  r.updated_at
from public.donation_requests r;

-- Helpful uniqueness guard: prevent duplicate pending request by same receiver for same donation.
create unique index if not exists uq_requests_pending_receiver_donation
  on public.donation_requests(donation_id, receiver_id)
  where status = 'pending';

-- Public-safe stats RPC (real counts only; no fabricated meals).
create or replace function public.public_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_donations', (select count(*) from public.donations),
    'active_donations', (select count(*) from public.donations where status in ('available','partially_reserved') and safe_collection_deadline > now() and remaining_quantity > 0),
    'completed_donations', (select count(*) from public.donations where status = 'completed'),
    'verified_donors', (select count(*) from public.profiles where role = 'donor' and is_verified = true),
    'verified_receivers', (select count(*) from public.profiles where role = 'receiver' and is_verified = true),
    'total_quantity_distributed', (select coalesce(sum(collected_quantity),0) from public.collections)
  );
$$;

-- Public-safe donations listing RPC (no pickup address/contact/notes/donor_id).
create or replace function public.public_available_donations()
returns table (
  id uuid,
  food_name text,
  category text,
  city text,
  quantity numeric(10,2),
  remaining_quantity numeric(10,2),
  unit text,
  image_url text,
  safe_collection_deadline timestamptz,
  status public.donation_status
)
language sql
stable
security definer
set search_path = public
as $$
  select d.id, d.food_name, d.category, d.city, d.quantity, d.remaining_quantity, d.quantity_unit as unit,
         d.image_url, d.safe_collection_deadline, d.status
  from public.donations d
  where d.status in ('available','partially_reserved')
    and d.safe_collection_deadline > now()
    and d.remaining_quantity > 0
  order by d.safe_collection_deadline asc;
$$;

-- Allow anon/authenticated to call only these public RPCs.
grant execute on function public.public_stats() to anon, authenticated;
grant execute on function public.public_available_donations() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage bucket for donation photos (idempotent).
-- Public read is allowed so donation cards can show images; uploads are
-- restricted by RLS policies in database/rls_policies.sql.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('donation-photos', 'donation-photos', true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Guard: prevent self-assigned admin role on profiles.
-- Service-role/backend SQL contexts can still manage admins when needed.
-- ---------------------------------------------------------------------------
create or replace function public.prevent_self_assigned_admin()
returns trigger
language plpgsql
security definer
as $$
begin
  if new.role = 'admin' then
    -- Supabase service_role requests use JWT role 'service_role'.
    if coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'Admin role cannot be self-assigned.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_self_assigned_admin on public.profiles;
create trigger trg_prevent_self_assigned_admin
before insert or update of role on public.profiles
for each row execute function public.prevent_self_assigned_admin();
