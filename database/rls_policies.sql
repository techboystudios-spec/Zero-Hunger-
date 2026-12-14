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
returns boolean as 
  select exists(select 1 from public.profiles p where p.id = uid and p.role = 'admin');
 language sql stable security definer;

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
  or (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()))
);

-- DONORS
drop policy if exists "donors_select_public_or_own_or_admin" on public.donors;
create policy "donors_select_public_or_own_or_admin" on public.donors
for select using (true); -- donor business info visible for donation cards; restrict sensitive cols via API/views if needed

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
drop policy if exists "donations_select_visible" on public.donations;
create policy "donations_select_visible" on public.donations
for select using (
  public.is_admin(auth.uid())
  or donor_id = auth.uid()
  or (status in ('available','partially_reserved') and safe_collection_deadline > now() and remaining_quantity > 0)
  or exists (select 1 from public.donation_requests r where r.donation_id = donations.id and r.receiver_id = auth.uid())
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
