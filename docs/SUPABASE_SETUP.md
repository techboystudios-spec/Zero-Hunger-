# Supabase setup

This project works in **demo mode** without Supabase. To use real authentication, persistence, Storage and RLS, follow these steps carefully.

## 1. Create a project

1. Create a free project at <https://supabase.com>.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the SQL files in this exact order:
   1. `database/schema.sql`
   2. `database/rls_policies.sql`
   3. `database/seed.sql` (optional — fictional sample data only)

Re-running the files is safe: they use `create table if not exists`, `create policy ...` and `drop policy if exists` patterns where appropriate.

The same SQL is mirrored under `supabase/migrations/` so Supabase branching can rebuild preview branches. The browser-client grants are included in `database/rls_policies.sql` and in `supabase/migrations/20261216151905_grant_app_table_access.sql`. Keep migration filenames in sync with the project's migration history.

## 2. Fill in `.env`

Copy `.env.example` to `.env` (`.env` is git-ignored) and set:

| Variable | Where to find it | Notes |
|---|---|---|
| `SUPABASE_URL` | Project Settings → API | e.g. `https://abcdefgh.supabase.co` |
| `SUPABASE_ANON_KEY` | Project Settings → API | Publishable/anon key; safe for browser config but keep it in backend config here |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API | **Backend only. Never expose.** |
| `SUPABASE_JWT_SECRET` | Project Settings → API → JWT Settings | Used for local HS256 token verification |
| `APP_URL` | Your deployed frontend URL | e.g. `https://zero-hunger-1122.vercel.app` |
| `FRONTEND_ORIGIN` | Same as `APP_URL` | Used for CORS |
| `ZH_SOCIAL_*` | Optional | Footer links; leave blank to hide |

Do **not** commit `.env`. Only placeholders belong in `.env.example`.

## 3. Email/password auth

1. Go to **Authentication → Providers → Email**.
2. Enable email sign-up.
3. For development you may disable email confirmation; for production keep it enabled.
4. Set **Site URL** to `APP_URL`.
5. Add these redirect URLs:
   - `APP_URL/`
   - `APP_URL/auth-callback.html`
   - `APP_URL/reset-password.html`

## 4. Google sign-in

1. Create OAuth client credentials in Google Cloud Console.
2. In Supabase, go to **Authentication → Providers → Google**, enable it and paste the client ID/secret.
3. Add Supabase's callback URL from the provider settings to Google's authorised redirect URIs.
4. Add `APP_URL/auth-callback.html` to Supabase's redirect allow list.
5. Restart the C++ backend after changing `.env`.

The frontend Google button calls `/api/auth/google`. Supabase redirects to
`auth-callback.html` with tokens in the URL fragment. That page sends the
access token to `/api/auth/callback`; the backend verifies it and resolves the
role from `profiles`. A role sent by the browser is never accepted.

## 5. Password reset

The forgot-password form calls `/api/auth/forgot-password`, which asks Supabase
to send a recovery email. The email link must open
`APP_URL/reset-password.html#access_token=...`. That page calls
`/api/auth/reset-password` to update the password through Supabase Auth.

## 6. Storage bucket

Run this in SQL Editor if the schema file did not create it:

```sql
insert into storage.buckets (id, name, public)
values ('donation-photos', 'donation-photos', true)
on conflict (id) do nothing;
```

`database/rls_policies.sql` adds policies so that:

- anyone can read public donation photos;
- an authenticated donor can upload only into their own folder;
- admins can manage all objects.

The backend upload endpoint enforces a 5 MB limit and sanitises file names.

## 7. Verify the setup

Start the backend and check:

```powershell
curl http://localhost:8080/api/config
```

Expected when configured:

```json
{"supabase_configured":true,"mode":"supabase", ...}
```

Then:

1. Register a donor and receiver.
2. Confirm both can sign in and land on the correct workspace.
3. Create a donation as the donor.
4. Browse and request it as the receiver.
5. Approve the request as the donor.
6. Confirm collection as the receiver.
7. Check that the admin dashboard shows the new records.

If you still see `"mode":"demo"`, Supabase environment values are missing or the backend was not restarted.

## Security checklist

- Service-role key and JWT secret exist only in `.env` on the backend host.
- Public registration cannot choose `admin`.
- Profiles RLS prevents users from changing their own `role` or `verification_status`.
- Dashboard load always calls `/api/auth/me`.
- Public donation preview never returns addresses, phone numbers or donor/receiver identities.
