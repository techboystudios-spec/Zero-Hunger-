-- Allow an account to switch between donor and receiver when the user
-- explicitly chooses that portal (used by Google sign-in).
-- Admin and verification fields remain server-controlled.

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
for update using (auth.uid() = id or public.is_admin(auth.uid()))
with check (
  public.is_admin(auth.uid())
  or (
    auth.uid() = id
    and role in ('donor', 'receiver')
    and is_verified = (select is_verified from public.profiles where id = auth.uid())
    and verification_status = (select verification_status from public.profiles where id = auth.uid())
  )
);
