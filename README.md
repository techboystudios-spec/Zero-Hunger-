# Zero Hunger

This is a static Vercel frontend + Supabase app (no C++ backend required for normal use).

## What works with Vercel + Supabase only
- Landing page and static frontend on Vercel
- Email/password sign up and sign in (Supabase Auth)
- Google sign-in (Supabase Auth provider)
- Password reset flow
- Role-based redirect (donor/receiver) after login

## 1) Supabase setup
1. Create a Supabase project.
2. In SQL Editor run:
   - `database/schema.sql`
   - `database/rls_policies.sql`
3. In **Authentication > URL Configuration** set:
   - Site URL: `https://YOUR-VERCEL-APP.vercel.app`
   - Redirect URLs:
     - `https://YOUR-VERCEL-APP.vercel.app/auth-callback.html`
     - `https://YOUR-VERCEL-APP.vercel.app/reset-password.html`
4. (For Google sign-in) In **Authentication > Providers > Google** enable Google and add your Google OAuth credentials.
5. Copy your project values from **Project Settings > API**:
   - Project URL
   - `anon` public key

## 2) Add Supabase keys to the frontend
Open `frontend/js/config.js` and paste:

```js
var SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
var SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_PUBLIC_KEY';
```

(Only the anon/public key goes in frontend. Never use the service_role key in frontend/Vercel.)

## 3) Deploy to Vercel
- Import the GitHub repo in Vercel.
- Root Directory: **repository root** (leave blank / `.`)
- Framework preset: Other
- Build command: none
- Output is handled by `vercel.json` (`outputDirectory: "frontend"`)

Deploy. The homepage, CSS, JS, and assets will load from `frontend/`.

## Notes
- The C++ backend/Docker is **not required** for Vercel+Supabase mode (Dockerfile removed).
- Some dashboard data features that depended on the custom C++ API may show a "needs backend" message until implemented via Supabase tables/RPCs. Auth/Google login works without the backend.
- For local UI preview: open `frontend/index.html` with a static server.

## Troubleshooting
- **Google login fails:** check Supabase Google provider is enabled and redirect URL exactly matches `https://YOUR-VERCEL-APP.vercel.app/auth-callback.html`.
- **"Supabase is not configured":** set `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `frontend/js/config.js`.
- **Unstyled page:** Vercel root must be repo root so `vercel.json` is used.
