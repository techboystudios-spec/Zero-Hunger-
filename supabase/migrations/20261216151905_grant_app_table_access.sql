-- Idempotent grants needed by the browser client (anon/publishable key + user JWT).
-- RLS still enforces which rows each user may read or modify.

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
