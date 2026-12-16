-- Zero Hunger Row Level Security policies
-- Run after schema.sql in Supabase SQL Editor.
-- IMPORTANT: keep service-role key backend-only. Frontend should use anon/publishable key + user JWT.

alter table public.profiles enable row level security;
alter table public.donors enable row level security;
alter table public.receivers enable row level security;
alter table public.donations enable row level security;
alter table public.donation_requests enable row level security;
alter table public.collections enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- Helper: is admin
create or replace function public.is_admin(uid uuid)
returns boolean
language sql stable security definer
as $$
  select exists(select 1 from public.profiles p where p.id = uid and p.role = 'admin');
$$;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
for select using (auth.uid() = id or public.is_admin(auth.uid()));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
for insert with check (auth.uid() = id and role in ('donor','receiver'));

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
for update using (auth.uid() = id or public.is_admin(auth.uid()))
with check (
  public.is_admin(auth.uid())
  or (
    auth.uid() = id
    -- Users may switch between donor and receiver when they choose a portal.
    -- Admin remains server-controlled, and verification cannot be self-approved.
    and role in ('donor', 'receiver')
    and is_verified = (select is_verified from public.profiles where id = auth.uid())
    and verification_status = (select verification_status from public.profiles where id = auth.uid())
  )
);

-- DONORS
-- IMPORTANT: do not expose donor contact details publicly. Public pages should use
-- public_available_donations() RPC (sanitized). Authenticated users can read donor
-- business display info for app flows; full details remain limited.
drop policy if exists "donors_select_public_or_own_or_admin" on public.donors;
drop policy if exists "donors_select_authenticated_or_admin" on public.donors;
create policy "donors_select_authenticated_or_admin" on public.donors
for select using (
  public.is_admin(auth.uid())
  or auth.uid() = id
  or auth.role() = 'authenticated'
);

drop policy if exists "donors_insert_own" on public.donors;
create policy "donors_insert_own" on public.donors
for insert with check (auth.uid() = id);

drop policy if exists "donors_update_own_or_admin" on public.donors;
create policy "donors_update_own_or_admin" on public.donors
for update using (auth.uid() = id or public.is_admin(auth.uid()));

-- RECEIVERS
drop policy if exists "receivers_select_own_or_admin_or_donor" on public.receivers;
create policy "receivers_select_own_or_admin_or_donor" on public.receivers
for select using (
  auth.uid() = id or public.is_admin(auth.uid())
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'donor')
);

drop policy if exists "receivers_insert_own" on public.receivers;
create policy "receivers_insert_own" on public.receivers
for insert with check (auth.uid() = id);

drop policy if exists "receivers_update_own_or_admin" on public.receivers;
create policy "receivers_update_own_or_admin" on public.receivers
for update using (auth.uid() = id or public.is_admin(auth.uid()));

-- DONATIONS
-- No anonymous direct table reads. Public/landing pages must use public_available_donations()
-- which returns sanitized columns only. This prevents leaking pickup_address/notes.
drop policy if exists "donations_select_visible" on public.donations;
create policy "donations_select_visible" on public.donations
for select using (
  public.is_admin(auth.uid())
  or donor_id = auth.uid()
  or exists (select 1 from public.donation_requests r where r.donation_id = donations.id and r.receiver_id = auth.uid())
  or (
    auth.role() = 'authenticated'
    and status in ('available','partially_reserved')
    and safe_collection_deadline > now()
    and remaining_quantity > 0
  )
);

drop policy if exists "donations_insert_own_donor" on public.donations;
create policy "donations_insert_own_donor" on public.donations
for insert with check (
  donor_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'donor')
);

drop policy if exists "donations_update_own_donor_or_admin" on public.donations;
create policy "donations_update_own_donor_or_admin" on public.donations
for update using (donor_id = auth.uid() or public.is_admin(auth.uid()))
with check (donor_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "donations_delete_own_donor_or_admin" on public.donations;
create policy "donations_delete_own_donor_or_admin" on public.donations
for delete using (donor_id = auth.uid() or public.is_admin(auth.uid()));

-- REQUESTS
drop policy if exists "requests_select_involved_or_admin" on public.donation_requests;
create policy "requests_select_involved_or_admin" on public.donation_requests
for select using (
  public.is_admin(auth.uid())
  or receiver_id = auth.uid()
  or exists (select 1 from public.donations d where d.id = donation_id and d.donor_id = auth.uid())
);

drop policy if exists "requests_insert_receiver" on public.donation_requests;
create policy "requests_insert_receiver" on public.donation_requests
for insert with check (
  receiver_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'receiver')
);

drop policy if exists "requests_update_involved_or_admin" on public.donation_requests;
create policy "requests_update_involved_or_admin" on public.donation_requests
for update using (
  public.is_admin(auth.uid())
  or receiver_id = auth.uid()
  or exists (select 1 from public.donations d where d.id = donation_id and d.donor_id = auth.uid())
);

-- COLLECTIONS
drop policy if exists "collections_select_involved_or_admin" on public.collections;
create policy "collections_select_involved_or_admin" on public.collections
for select using (public.is_admin(auth.uid()) or donor_id = auth.uid() or receiver_id = auth.uid());

drop policy if exists "collections_insert_involved" on public.collections;
create policy "collections_insert_involved" on public.collections
for insert with check (public.is_admin(auth.uid()) or donor_id = auth.uid() or receiver_id = auth.uid());

-- NOTIFICATIONS
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
for select using (user_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "notifications_insert_admin_or_self" on public.notifications;
create policy "notifications_insert_admin_or_self" on public.notifications
for insert with check (public.is_admin(auth.uid()) or user_id = auth.uid());

-- ACTIVITY LOGS
drop policy if exists "activity_logs_select_admin" on public.activity_logs;
create policy "activity_logs_select_admin" on public.activity_logs
for select using (public.is_admin(auth.uid()));

drop policy if exists "activity_logs_insert_admin_or_actor" on public.activity_logs;
create policy "activity_logs_insert_admin_or_actor" on public.activity_logs
for insert with check (public.is_admin(auth.uid()) or actor_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage: donation-photos bucket policies (idempotent)
-- Run after creating the bucket in Supabase Storage.
-- Path convention used by backend: <donor_user_id>/<timestamp>-filename
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('donation-photos', 'donation-photos', true)
on conflict (id) do nothing;

-- Public read for donation images (bucket is public; policy keeps intent explicit).
drop policy if exists "donation_photos_public_read" on storage.objects;
create policy "donation_photos_public_read" on storage.objects
for select using (bucket_id = 'donation-photos');

-- Donors can upload only into their own folder.
drop policy if exists "donation_photos_donor_insert_own_folder" on storage.objects;
create policy "donation_photos_donor_insert_own_folder" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'donation-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'donor')
);

-- Donors can update/delete only their own objects; admins can manage all.
drop policy if exists "donation_photos_donor_update_own" on storage.objects;
create policy "donation_photos_donor_update_own" on storage.objects
for update to authenticated
using (
  bucket_id = 'donation-photos'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin(auth.uid()))
);

drop policy if exists "donation_photos_donor_delete_own" on storage.objects;
create policy "donation_photos_donor_delete_own" on storage.objects
for delete to authenticated
using (
  bucket_id = 'donation-photos'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin(auth.uid()))
);

-- ---------------------------------------------------------------------------
-- Table/function grants required by the browser client.
-- RLS still enforces which rows each user may read or modify.
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

grant select, insert, update
  on public.profiles, public.donors, public.receivers
  to authenticated;

grant select, insert, update, delete
  on public.donations
  to authenticated;

grant select, insert, update
  on public.donation_requests, public.collections, public.notifications
  to authenticated;

grant select, insert
  on public.activity_logs
  to authenticated;

grant select
  on public.donation_categories
  to anon, authenticated;

grant execute on function public.public_stats() to anon, authenticated;
grant execute on function public.public_available_donations() to anon, authenticated;
grant execute on function public.approve_donation_request(uuid, uuid, numeric) to authenticated;
grant execute on function public.confirm_collection(uuid, uuid) to authenticated;

-- Every future public table must get explicit grants plus RLS in its migration.
