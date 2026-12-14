# Zero Hunger

A complete, unified food-rescue platform built as a university Data Structures & Algorithms project.

**One website. One URL. Three role dashboards inside the same application.**

- Public homepage: `/index.html`
- Authenticated workspace: `/app.html#/donor/overview`, `#/receiver/overview`, `#/admin/overview`
- DSA Lab: `/dsa-lab.html`
- Google OAuth callback: `/auth-callback.html`
- Password reset: `/reset-password.html`

The browser is a clean, responsive frontend. **All business rules, role checks and data structures run in the C++17 backend.** Supabase provides PostgreSQL, Auth, Storage and Row Level Security. Without Supabase credentials the backend starts in a clearly labelled **Demo Mode** using fictional in-memory data.

> No real NGO partnership is claimed. All sample people, businesses and organisations are fictional.

---

## Contents

1. [What the project does](#what-the-project-does)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Quick start — demo mode](#quick-start--demo-mode)
5. [Supabase setup](#supabase-setup)
6. [Demo accounts](#demo-accounts)
7. [Application features](#application-features)
8. [Authentication](#authentication)
9. [DSA used in real features](#dsa-used-in-real-features)
10. [DSA Lab](#dsa-lab)
11. [API endpoints](#api-endpoints)
12. [Tests](#tests)
13. [Deployment](#deployment)
14. [Troubleshooting](#troubleshooting)
15. [Academic integrity](#academic-integrity)

---

## What the project does

Zero Hunger connects three roles:

- **Donors** — restaurants, hotels, bakeries, grocery stores and households publish surplus food with quantity, condition, expiry, pickup details and an optional photo.
- **Receivers** — community kitchens and individuals browse available food, filter it, request a quantity and confirm collection.
- **Admins** — verify or suspend users and monitor donations, requests, reports and activity logs.

Visitors can see a **sanitized read-only preview** of available food on the homepage. Pickup addresses, donor contact details and receiver information are never exposed there.

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | C++17, Crow 1.3.5 single header, libcurl, nlohmann/json, OpenSSL |
| Database / Auth | Supabase PostgreSQL, GoTrue Auth, Storage, RLS, RPC functions |
| Frontend | Vanilla HTML, CSS and JavaScript — no framework or Node build step |
| Build | CMake + Ninja |
| DSA | Custom C++ headers: linked list, queue, stack, hash table, searching, sorting, plus existing priority queue and graph demos |

Free and open-source tools only. No secrets are stored in source code.

---

## Project structure

```text
Zero hunger/
├─ backend/
│  ├─ algorithms/        # C++ DSA headers
│  ├─ config/            # .env loader
│  ├─ controllers/       # Auth routes and AppContext
│  ├─ middleware/        # JWT verification and CORS
│  ├─ routes/            # REST route registration
│  ├─ services/          # Supabase, Auth, Donation, Matching, DemoStore
│  └─ main.cpp
├─ frontend/
│  ├─ index.html         # Public homepage
│  ├─ app.html           # One authenticated workspace; hash routes for all roles
│  ├─ auth-callback.html # Supabase Google OAuth redirect target
│  ├─ reset-password.html
│  ├─ dsa-lab.html
│  ├─ assets/            # Optimised, licensed imagery
│  ├─ css/style.css      # Unified design system
│  └─ js/                # config, api, common, auth, home, app
├─ database/
│  ├─ schema.sql
│  ├─ rls_policies.sql
│  └─ seed.sql
├─ docs/
│  ├─ SUPABASE_SETUP.md
│  └─ DEPLOYMENT.md
├─ tests/
│  ├─ dsa_tests.cpp
│  └─ api_smoke_test.ps1
├─ vercel.json
├─ .env.example
├─ .gitignore
└─ CMakeLists.txt
```

Old `frontend/donor/`, `frontend/receiver/` and `frontend/admin/` URLs remain only as harmless redirects into `/app.html`. There are no separate portals or separate deployments.

---

## Quick start — demo mode

Demo mode needs **no Supabase account**. It exercises the full UI and API with fictional in-memory data that resets when the server restarts.

### Requirements

- MSYS2 UCRT64 on Windows (or Linux/macOS) with g++ C++17, CMake ≥ 3.16, Ninja, libcurl, OpenSSL, nlohmann/json, Asio and Crow `crow_all.h` v1.3.5.

```bash
pacman -S --noconfirm --needed mingw-w64-ucrt-x86_64-{cmake,ninja,gcc,curl,openssl,nlohmann-json,asio}
```

Place `crow_all.h` in `D:/MYSYS UCRT64/ucrt64/include/`.

### Build and run

```powershell
$env:Path = "D:\MYSYS UCRT64\ucrt64\bin;D:\MYSYS UCRT64\usr\bin;" + $env:Path
Set-Location "C:\Users\User\Desktop\Zero hunger"
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --target all
.\build\zero_hunger_server.exe
```

The API listens on `http://localhost:8080`.

Serve the static frontend in another terminal:

```powershell
D:\MYSYS UCRT64\ucrt64\bin\python.exe -m http.server 5500 --directory frontend
```

Open `http://localhost:5500?api=http://localhost:8080` so the split-origin frontend can reach the API. You can also set `<meta name="zh-api-base" content="http://localhost:8080">` in the pages, or use `window.ZH_API_BASE`. For production, leave it empty and use the same-origin proxy described in [Deployment](#deployment).

---

## Supabase setup

See **[docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)** for the exact SQL order, environment variables, Google OAuth redirect URLs, Storage bucket policies and a configuration checklist.

Short version:

1. Create a Supabase project.
2. Run `database/schema.sql`, then `database/rls_policies.sql`, then optional `database/seed.sql`.
3. Copy `.env.example` to `.env` and fill in the Supabase URL, anon/publishable key, service-role key and JWT secret.
4. Set `APP_URL` to the public frontend URL.
5. Enable Google in Supabase Auth and add `<APP_URL>/auth-callback.html` as a redirect URL.
6. Rebuild and start the C++ backend.

Never put the service-role key, JWT secret or OAuth client secret in frontend files.

---

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@zerohunger.local` | `admin123` |
| Donor | `donor1@zerohunger.demo` | `demo123` |
| Receiver | `receiver1@zerohunger.demo` | `demo123` |

Additional demo donors and receivers use `demo123`. Public registration allows **donor and receiver only** — admin is never a public option.

---

## Application features

### Public homepage

Clean white navbar, off-white canvas, circular hero image, decorative shapes, donor/receiver CTAs, categories, three-step how-it-works, real impact statistics, sanitized available-food preview, food-waste benefits, prominent Sign In and Get Started actions, and a configured footer.

### Donor workspace

Overview, Create New Donation, My Donations, Donation Status, Receiver Requests, Donation History and Profile Settings.

The donation form includes food name, category, quantity, unit, condition, description, preparation date, expiry, pickup address, pickup time, photo, allergens, storage requirements, instructions, vegetarian flag and mandatory food-safety confirmation. Donors can edit, cancel and delete eligible listings and approve or reject requests.

### Receiver workspace

Overview, Browse Available Food, My Requests, Approved Requests, Collection History and Profile Settings.

Browse supports search, category, city, minimum quantity and expiry filters. Requests are limited to the available quantity; pending requests can be cancelled and approved requests can be confirmed as collected.

### Admin workspace

Overview, User Management, Donor Management, Receiver Management, Donation Management, Request Management, Reports, Activity Logs and Disputes. Verification and suspension actions are enforced on the server and in RLS.

### DSA Lab

A redesigned page that calls the live C++ endpoints and shows output, steps and complexity for each algorithm.

---

## Authentication

- Email/password sign in and registration.
- Real Supabase Google OAuth path with a dedicated callback page.
- Forgot-password request and password reset pages.
- Password visibility toggles.
- Client-side validation plus server-side validation.
- Role is always re-fetched from `/api/auth/me`; `localStorage` is only a convenience cache, never the authority.
- Profile role changes are impossible from the browser. Registration rejects `admin`.

Google sign-in, password recovery and live persistence require real Supabase credentials. Until then the app clearly reports demo mode; it does not pretend those flows are live.

---

## DSA used in real features

The project deliberately uses beginner-friendly structures that are easy to explain in a presentation:

| Structure / algorithm | Real use in the application | Complexity |
|---|---|---|
| Linked List | Recent activity feed in dashboards | Traversal O(n) |
| Queue | Pending-request review order (first come, first served) | Enqueue/dequeue O(1) |
| Hash Table | Category counts and fast lookup/index of records | Average O(1) |
| Linear Search | Searching donation names, categories and cities | O(n) |
| Binary Search | Finding a record in an already sorted small list | O(log n) |
| Bubble Sort / Insertion Sort | Small expiry watchlists and short ranked lists | O(n²) |
| Stack | Recent admin actions / undo demonstration | Push/pop O(1) |

`GET /api/app-insights` computes these from real donation and request records and shows the result in the dashboards. The DSA Lab also demonstrates the existing priority queue and graph headers, but they are not required for core donor/receiver/admin workflows.

Recommendation scoring remains the existing C++ logic: category 30%, location 25%, expiry urgency 25%, quantity 20%; expired/unavailable donations score zero.

---

## DSA Lab

| Menu item | Endpoint prefix | Operations |
|---|---|---|
| Linked List | `/api/dsa/linked-list` | insert, delete, search, display |
| Queue | `/api/dsa/queue` | enqueue, dequeue, peek, display |
| Priority Queue | `/api/dsa/priority-queue` | insert, extract, peek, display |
| Hash Table | `/api/dsa/hash-table` | insert, search, delete, display |
| Sorting | `/api/dsa/sorting` | merge / quick / insertion |
| Searching | `/api/dsa/searching` | linear / binary |
| Graph | `/api/dsa/graph` | BFS, DFS, Dijkstra, display |
| Stack | `/api/dsa/stack` | push, pop, peek, display |

Every response includes `output`, `steps`, `time_complexity` and `space_complexity`.

---

## API endpoints

### Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/config` | Mode, configuration and social links |
| GET | `/api/public/stats` | Real platform statistics |
| GET | `/api/public/donations` | Sanitized available-food preview |
| POST | `/api/auth/register` | Register donor/receiver |
| POST | `/api/auth/login` | Email/password sign in |
| POST | `/api/auth/logout` | Sign out |
| POST | `/api/auth/refresh` | Refresh token |
| GET / POST | `/api/auth/google` | Google OAuth URL |
| POST | `/api/auth/callback` | Verify OAuth token and resolve role |
| POST | `/api/auth/forgot-password` | Send reset link |
| POST | `/api/auth/reset-password` | Set a new password |
| GET | `/api/auth/me` | Current verified profile |

### Authenticated

| Method | Path | Purpose |
|---|---|---|
| PUT | `/api/profile` | Update safe profile fields |
| GET | `/api/app-insights` | Real-data DSA insights |
| GET | `/api/donor/dashboard` | Donor statistics |
| GET | `/api/donations/my` | Own donations |
| POST | `/api/donations` | Create donation |
| PUT / DELETE | `/api/donations/{id}` | Edit / remove donation |
| POST | `/api/upload` | Upload photo to Supabase Storage |
| GET | `/api/receiver/dashboard` | Receiver statistics |
| GET | `/api/donations` | Available donations |
| GET | `/api/recommendations` | Ranked matches |
| POST | `/api/requests` | Submit request |
| GET | `/api/requests/my` | Own requests |
| PUT | `/api/requests/{id}/approve` | Approve request |
| PUT | `/api/requests/{id}/reject` | Reject request |
| PUT | `/api/requests/{id}/cancel` | Cancel request |
| POST | `/api/requests/{id}/confirm-collection` | Confirm collection |
| GET | `/api/admin/dashboard` | Platform statistics |
| GET | `/api/admin/users` | User management list |
| PUT | `/api/admin/users/{id}/verify` | Verify or suspend account |
| GET | `/api/admin/{donors,receivers,donations,requests,activity,disputes}` | Admin lists |

All cross-origin responses include CORS headers.

---

## Tests

```powershell
.\build\dsa_tests.exe
powershell -ExecutionPolicy Bypass -File tests\api_smoke_test.ps1
```

Run the smoke test while the backend is running. Actual results are recorded in the terminal output during verification; do not claim a passing result unless you ran it.

---

## Deployment

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

Summary:

- Deploy `frontend/` as a static site — one public URL.
- Set the `<meta name="zh-api-base" content="...">` value in each page or `window.ZH_API_BASE` to the C++ backend origin. Leave it empty for same-origin proxying.
- `vercel.json` contains a placeholder rewrite to the backend host; replace `YOUR_BACKEND_HOST` with your real long-running C++ service.
- Vercel cannot run the persistent Crow server. Use a VPS, container host or another long-running service for the backend.
- Configure `APP_URL` and Supabase redirect URLs to the same public frontend domain.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `crow_all.h: No such file` | Install Crow v1.3.5 and put the header in the compiler include path. |
| Cannot reach the API | Start the C++ server; check `/api/health`; set `ZH_API_BASE` correctly. |
| Google button says not configured | Add Supabase credentials and enable Google provider. |
| Reset email never arrives | Check Supabase Auth email settings and redirect URLs. |
| CORS error | Set `FRONTEND_ORIGIN` to the exact frontend origin and restart the backend. |
| Data disappears on restart | Expected in demo mode; configure Supabase for persistence. |
| Dashboard redirects unexpectedly | The role is verified server-side; sign in with the correct account. |

---

## Academic integrity

- All sample data is fictional.
- No real NGO partnerships or production claims are made.
- The project is intended as a university DSA coursework demonstration.
- Hero and category photos are free-to-use Unsplash images; see `frontend/assets/ATTRIBUTION.txt`.

Free and open source for educational use. Supabase, Crow, libcurl, nlohmann/json and ASIO retain their respective licenses.
