# 🌱 Zero Hunger

A university **Data Structures & Algorithms** project: a working food-rescue web app with a **C++17 REST backend**, **Supabase** persistence/auth/RLS, a **vanilla HTML/CSS/JS frontend**, three role portals, and an **interactive DSA Lab**.

> Every algorithm runs in C++. The browser only sends input and displays the result — no JavaScript implementation replaces the C++ code.

---

## Table of Contents

1. [What the project does](#what-the-project-does)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Quick start (demo mode, no Supabase)](#quick-start-demo-mode-no-supabase)
5. [Running with Supabase (real persistence)](#running-with-supabase-real-persistence)
6. [Demo accounts](#demo-accounts)
7. [Portals and features](#portals-and-features)
8. [DSA Lab](#dsa-lab)
9. [API endpoints](#api-endpoints)
10. [Data structures & complexity](#data-structures--complexity)
11. [Tests](#tests)
12. [Deploying to Vercel (important note)](#deploying-to-vercel-important-note)
13. [Troubleshooting](#troubleshooting)
14. [Academic integrity note](#academic-integrity-note)

---

## What the project does

Zero Hunger connects three roles:

- **Donors** (restaurants, bakeries, grocery stores, households) post surplus food with a quantity, category, location and safe-collection deadline.
- **Receivers** (community kitchens, charities) browse available food, get **algorithmically ranked recommendations**, submit requests, and confirm collections.
- **Admins** verify users, monitor all donations and requests, and review the activity log.

All actions go through the C++ backend. Data is stored in Supabase PostgreSQL with Row Level Security when configured; otherwise the app runs in a clearly-marked **demo mode** with fictional in-memory data.

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | C++17, [Crow](https://crowcpp.org/) (single-header), libcurl, nlohmann/json, OpenSSL |
| Database / Auth | Supabase (PostgreSQL, Auth, Storage, RLS, RPC functions) |
| Frontend | Plain HTML, CSS, JavaScript (no framework, no Node.js build step) |
| Build | CMake + Ninja (or any CMake generator) |
| DSA | Custom C++ implementations of linked list, queue, priority queue, hash table, sorting, searching, graph, stack |

All dependencies are free and open source. **No paid APIs or proprietary services** are used.

---

## Project structure

```
Zero hunger/
├─ backend/
│  ├─ algorithms/        # Custom C++ DSA implementations
│  │  ├─ LinkedList.h
│  │  ├─ Queue.h
│  │  ├─ PriorityQueue.h
│  │  ├─ HashTable.h
│  │  ├─ Sorting.h
│  │  ├─ Searching.h
│  │  ├─ Graph.h
│  │  └─ Stack.h
│  ├─ config/            # .env loader
│  ├─ controllers/       # Auth routes, shared AppContext
│  ├─ middleware/        # JWT auth, CORS
│  ├─ routes/            # Route registration + all API handlers
│  ├─ services/          # Supabase REST, Auth, Donations, Matching, DemoStore
│  ├─ main.cpp
│  └─ CMakeLists.txt
├─ frontend/
│  ├─ index.html         # Landing page + sign in / register
│  ├─ dsa-lab.html       # Interactive DSA Lab
│  ├─ css/style.css
│  ├─ js/api.js          # API client (fetch wrapper, token handling)
│  ├─ js/common.js       # UI helpers
│  ├─ admin/index.html
│  ├─ donor/index.html
│  └─ receiver/index.html
├─ database/
│  ├─ schema.sql         # Tables, enums, triggers, RPC functions
│  ├─ rls_policies.sql   # Row Level Security policies
│  └─ seed.sql           # Fictional sample data
├─ tests/
│  ├─ dsa_tests.cpp      # 38 C++ unit tests for the DSA layer
│  └─ api_smoke_test.ps1 # 53 live API endpoint checks (PowerShell)
├─ .env.example          # Configuration template (placeholders only)
├─ .gitignore            # Ignores .env, build artifacts, binaries
└─ CMakeLists.txt        # Top-level build
```

---

## Quick start (demo mode, no Supabase)

**Demo mode** runs the full API with fictional in-memory data. Nothing is persisted; data resets when the server restarts. This is the fastest way to explore the project.

### 1. Requirements

- **MSYS2 UCRT64** on Windows (or a Linux/macOS environment) with:
  - g++ / clang++ with C++17 support
  - CMake ≥ 3.16 and Ninja
  - `mingw-w64-ucrt-x86_64-curl`, `mingw-w64-ucrt-x86_64-openssl`,
    `mingw-w64-ucrt-x86_64-nlohmann-json`, `mingw-w64-ucrt-x86_64-asio`
  - `crow_all.h` (v1.3.5 single header) in the compiler include path

On MSYS2 UCRT64 you can install the packages with:

```bash
pacman -S --noconfirm --needed mingw-w64-ucrt-x86_64-{cmake,ninja,gcc,curl,openssl,nlohmann-json,asio}
```

Download the Crow single header from the
[Crow releases page](https://github.com/CrowCpp/Crow/releases) and place
`crow_all.h` in `D:/MYSYS UCRT64/ucrt64/include/` (adjust for your install path).

### 2. Build

In PowerShell:

```powershell
$env:Path = "D:\MYSYS UCRT64\ucrt64\bin;D:\MYSYS UCRT64\usr\bin;" + $env:Path
Set-Location "C:\Users\User\Desktop\Zero hunger"
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --target all
```

This produces two executables in `build/`:

- `zero_hunger_server.exe` — the REST API
- `dsa_tests.exe` — the DSA unit tests

### 3. Start the backend

```powershell
.\build\zero_hunger_server.exe
```

You should see:

```
Zero Hunger C++ API starting...
[INFO] Supabase not configured -> DEMO MODE (fictional sample data, no persistence).
Listening on http://localhost:8080
```

### 4. Serve the frontend

The frontend is static; use any static file server. For example, with Python:

```powershell
python -m http.server 5500 --directory frontend
```

Then open **http://localhost:5500** in your browser.

> Keep the C++ backend running in another terminal — the frontend calls it at `http://localhost:8080`.

---

## Running with Supabase (real persistence)

1. Create a free project at [supabase.com](https://supabase.com/).
2. In the Supabase SQL editor, run these files **in order**:
   1. `database/schema.sql`
   2. `database/rls_policies.sql`
   3. `database/seed.sql` (optional; fictional sample data)
3. Copy `.env.example` to `.env` and fill in:
   - `SUPABASE_URL` — e.g. `https://abcdefgh.supabase.co`
   - `SUPABASE_ANON_KEY` — the publishable/anon key
   - `SUPABASE_SERVICE_ROLE_KEY` — backend-only, never put this in the browser
   - `SUPABASE_JWT_SECRET` — backend-only, for token verification
   - `FRONTEND_ORIGIN` — the URL your frontend is served from
4. Rebuild and start the backend. It will log:
   ```
   [INFO] Supabase configured -> connected to https://...
   ```

Security notes:

- `.env` is git-ignored. Only `.env.example` (with placeholders) belongs in Git.
- The service-role key and JWT secret must **never** be exposed to frontend code.
- RLS policies in `database/rls_policies.sql` enforce role-based access in the database itself.

JWT validation uses **local HS256 signature verification** with `SUPABASE_JWT_SECRET`
(`backend/middleware/JwtVerifier.h`) — forged or expired tokens are rejected
before any database call. If no secret is configured, it falls back to calling
Supabase's `/auth/v1/user` endpoint, where Supabase validates the token.

Photo uploads (`POST /api/upload`) go to the Supabase Storage bucket
`donation-photos`; create that bucket in your Supabase Storage settings and allow
authenticated donors to insert objects there.

---

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@zerohunger.local` | `admin123` |
| Donor | `donor1@zerohunger.demo` | `demo123` |
| Receiver | `receiver1@zerohunger.demo` | `demo123` |

Additional demo donors (`donor2`–`donor6`) and receivers (`receiver2`–`receiver6`) use `demo123`.

> Public registration creates donor/receiver accounts only. Admin accounts are never publicly registrable.

---

## Portals and features

### Landing page (`frontend/index.html`)
- Hero section and feature overview
- Sign in and register forms
- Links to all three portals and the DSA Lab
- Demo-account quick reference

### Donor portal (`frontend/donor/index.html`)
- Dashboard: total donations, active listings, pending/approved requests, quantity distributed
- Post surplus food (with mandatory food-safety confirmation)
- View/edit/delete own donations
- Approve or reject incoming receiver requests

### Receiver portal (`frontend/receiver/index.html`)
- Dashboard: available donations, submitted/approved/rejected requests, collections, food received
- Browse all available food
- Filter by category, city and quantity → ranked recommendations
- Submit requests and confirm collections

### Admin portal (`frontend/admin/index.html`)
- Platform-wide statistics
- View donors, receivers, donations, requests and the activity log
- Verify/unverify users

### DSA Lab (`frontend/dsa-lab.html`)
- Sidebar menu of 10 algorithms
- Input form per operation
- Calls the live C++ endpoints
- Displays output, step-by-step explanation, time/space complexity and input sent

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
| Graph | `/api/dsa/graph` | BFS, DFS, Dijkstra, adjacency list |
| Stack | `/api/dsa/stack` | push, pop, peek, display |

Every response includes `output`, `steps`, `time_complexity` and `space_complexity`.

---

## API endpoints

### Public
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/config` | Mode/configuration info |
| POST | `/api/auth/register` | Register donor/receiver |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| POST | `/api/auth/refresh` | Refresh token |
| GET | `/api/auth/me` | Current user |

### Donor (Bearer token, role `donor`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/donor/dashboard` | Donor statistics |
| GET | `/api/donations/my` | Own donations |
| POST | `/api/donations` | Create donation |
| POST | `/api/upload` | Upload food photo to Supabase Storage |
| PUT | `/api/donations/{id}` | Update donation |
| DELETE | `/api/donations/{id}` | Delete donation |
| GET | `/api/donations/{id}/requests` | Requests for own donation |
| PUT | `/api/requests/{id}/approve` | Approve request |
| PUT | `/api/requests/{id}/reject` | Reject request |

### Receiver (Bearer token, role `receiver`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/receiver/dashboard` | Receiver statistics |
| GET | `/api/donations` | List available donations |
| GET | `/api/donations/{id}` | Donation detail |
| POST | `/api/requests` | Submit request |
| GET | `/api/requests/my` | Own requests |
| GET | `/api/recommendations` | Ranked matches |
| POST | `/api/requests/{id}/confirm-collection` | Confirm collection |
| GET | `/api/notifications` | User notifications |

### Admin (Bearer token, role `admin`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/admin/dashboard` | Platform statistics |
| GET | `/api/admin/{donors\|receivers\|donations\|requests\|activity}` | List records |
| PUT | `/api/admin/users/{id}/verify` | Verify/unverify user |

### DSA Lab (public)
`POST /api/dsa/...` endpoints listed in the [DSA Lab](#dsa-lab) table, plus `GET /api/dsa/algorithms`.

All cross-origin responses include CORS headers; `OPTIONS` preflight is handled globally.

---

## Data structures & complexity

| Structure | Used for | Key operations |
|---|---|---|
| Singly Linked List | Food item lists | Insert head O(1), search/traverse O(n) |
| Queue (FIFO) | Request processing | Enqueue/dequeue O(1) |
| Priority Queue (min-heap) | Expiry urgency | Insert/extract O(log n), peek O(1) |
| Hash Table (chaining) | Fast key lookup | Average O(1), worst O(n) |
| Sorting (merge/quick/insertion) | Ranked results | O(n log n) average; O(n²) for insertion |
| Searching (linear/binary) | Finding records | O(n) / O(log n) |
| Graph (BFS/DFS/Dijkstra) | City routing | O(V+E) / O((V+E) log V) |
| Stack (LIFO) | Reversible admin actions | Push/pop O(1) |

**Recommendation matching score** (in `MatchingService`):

- Category match: **30%**
- Location/city match: **25%**
- Expiry urgency: **25%**
- Quantity suitability: **20%**

Expired or unavailable donations score `0`. Results are sorted with quick sort — `O(n log n)` time, `O(n)` space.

---

## Tests

### DSA unit tests (C++)

```powershell
.\build\dsa_tests.exe
```

Expected: `=== RESULTS: 38 passed, 0 failed ===`

### API smoke test (live HTTP)

Start the backend in demo mode, then:

```powershell
powershell -ExecutionPolicy Bypass -File tests\api_smoke_test.ps1
```

Expected: `=== RESULTS: 53 passed, 0 failed ===`

> Both tests were actually executed during development; results are not simulated.

---

## Deploying to Vercel (important note)

**Vercel serves static files and serverless functions; it does not run a persistent C++ Crow server.**

Recommended approach:

1. **Frontend → Vercel**: import the repository and set the build output to `frontend` (no build command needed). All pages and assets are static.
2. **Backend → a C++-capable host**: run `zero_hunger_server.exe` (or a Linux build) on a VPS, a container service, or any host that lets you run a long-lived process (e.g. Render, Fly.io, a small VM). Configure `FRONTEND_ORIGIN` to your Vercel URL.
3. Point `ZH_API_BASE` in `frontend/js/api.js` at your backend URL before deploying, or define it globally in the page.

If you only deploy the frontend to Vercel without a running backend, the pages will load but API calls will fail. Demo mode requires the C++ server too.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `crow_all.h: No such file` | Put the single header in your compiler's include directory (see Quick start). |
| `cannot open output file ... Permission denied` | Stop a running `zero_hunger_server.exe` before rebuilding. |
| Frontend says "Cannot reach the server" | Start the backend and confirm `http://localhost:8080/api/health` returns `{"status":"ok"}`. |
| Login works but pages redirect | Make sure you use the correct portal (each role can only access its own portal). |
| CORS error in browser | Set `FRONTEND_ORIGIN` in `.env` to your frontend's exact URL and restart the backend. |
| Data disappears on restart | That is expected in demo mode. Configure Supabase for persistence. |

---

## Academic integrity note

- All sample people, businesses and organizations are **fictional** and created for demonstration.
- No real NGO partnerships or real-world deployment claims are made.
- The project is intended as a university DSA coursework demonstration.

---

## License

Free and open source for educational use. Supabase, Crow, libcurl, nlohmann/json and ASIO retain their respective licenses.
