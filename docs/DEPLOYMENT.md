# Deployment

Zero Hunger is deployed as **one static frontend application plus one C++ API service**. Vercel can host the frontend; it cannot run a persistent Crow server.

## Recommended architecture

```text
Browser
  │
  ├── https://your-domain.example/            → static frontend (Vercel)
  └── https://your-domain.example/api/*       → rewritten/proxied to C++ backend
```

If you do not configure a proxy, the frontend can call a separate backend origin by setting `ZH_API_BASE`.

## 1. Deploy the frontend

1. Import the GitHub repository into Vercel.
2. Set the project root to `frontend/`.
3. Build command: **none**. Output directory: the root of `frontend/`.
4. Deploy.

> The root `vercel.json` in this repository is only for deployments made from the
> repository root. If you set Root Directory to `frontend/`, Vercel uses
> `frontend/vercel.json` instead. Never use a catch-all rewrite that sends
> `/css/*`, `/js/*` or `/assets/*` to `index.html`; that makes the browser
> receive HTML instead of CSS/JS/images and produces an unstyled page.

The public URL serves `/index.html` automatically. Dashboards are internal hash routes:

- `/app.html#/donor/overview`
- `/app.html#/receiver/overview`
- `/app.html#/admin/overview`

The old `/donor/`, `/receiver/` and `/admin/` paths are only redirects into `/app.html`.

## 2. Point the frontend at the backend

There are two supported ways:

### Same-origin proxy (preferred)

`vercel.json` contains a rewrite placeholder:

```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "https://YOUR_BACKEND_HOST.example.com/api/$1" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Replace `YOUR_BACKEND_HOST.example.com` with your real backend host. Keep every frontend page's API base empty:

```html
<meta name="zh-api-base" content="">
```

Then browser requests to `/api/...` go through your domain, so there is no CORS problem.

### Separate backend origin

If you do not use a proxy, set the API base in each page:

```html
<meta name="zh-api-base" content="https://api.your-domain.example">
```

Or set it globally before `api.js` loads:

```html
<script>window.ZH_API_BASE = 'https://api.your-domain.example';</script>
```

For local development you can also append `?api=http://localhost:8080` to a page URL.

## 3. Run the C++ backend

Use any host that supports a long-running process or container: a small VPS, Fly.io, Render background service, or Docker on your own server.

```powershell
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --target all
.\build\zero_hunger_server.exe .env
```

The server listens on port `8080` by default. Put it behind HTTPS in production.

Set `APP_URL` and `FRONTEND_ORIGIN` in `.env` to the exact public frontend URL. If you use separate origins without a proxy, CORS requires the exact scheme, host and port.

## 4. Supabase settings for production

- Set Supabase **Site URL** to `APP_URL`.
- Add these redirect URLs:
  - `APP_URL/`
  - `APP_URL/auth-callback.html`
  - `APP_URL/reset-password.html`
- Enable Google provider if you want the Google button to work.
- Use a real SMTP provider for password reset emails.
- Never expose the service-role key or JWT secret in frontend code or Vercel environment variables used by the browser.

See [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

## 5. HTTPS and storage

- Browser `fetch`, OAuth and password reset links require HTTPS in production.
- The `donation-photos` bucket is public-read; do not upload sensitive documents there.
- Uploaded file paths begin with the donor's user id, and Storage RLS restricts writes to that folder.

## 6. Verification after deployment

Open the public URL and check:

1. Homepage loads with images and real statistics (or clearly labelled demo zeros).
2. Sign In and Get Started open the auth dialog.
3. Registering as donor/receiver redirects to the correct workspace.
4. Refreshing a dashboard keeps the user signed in and verifies the role from the API.
5. Google, forgot-password and reset flows work when Supabase is configured.
6. Donor → receiver → admin workflows pass using the smoke test checklist.
7. Mobile navigation, dashboard sidebars and tables work without horizontal page overflow.

## Important limitation

Vercel's free/hobby platform runs serverless functions, not a persistent C++ process. If you cannot host the backend, the app will still deploy as a polished UI, but API calls will fail and the pages will say the API is unreachable. That is expected; it is not a frontend bug.
