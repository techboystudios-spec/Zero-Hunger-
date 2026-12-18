# Zero Hunger

Zero Hunger is a community food-sharing platform that connects surplus food donors with receivers to reduce food waste and support people in need. It supports role-based access for donors, receivers, and admins, with a static frontend and Supabase-powered authentication/data.

## Project Overview

- **Purpose:** Reduce food waste by connecting donors (restaurants/businesses/individuals) with receivers (NGOs, community kitchens, individuals, etc.).
- **Main modules:** Public landing pages, authentication, donor dashboard, receiver dashboard, admin dashboard, donation/request flow, and a DSA lab/demo module.
- **Deployment model:** Static frontend on Vercel + Supabase (no backend required for core auth and normal frontend use). An optional C++ API backend is included for extended/backend-driven features.

## Tech Stack

### Frontend
- **Languages:** HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Architecture:** Static multi-page frontend (no React/Vue/build framework)
- **Key pages:** `index.html` (landing), `app.html` (dashboard app), `auth-callback.html`, `reset-password.html`, `dsa-lab.html`, blog pages
- **Styling:** Custom responsive CSS (`frontend/css/style.css`)
- **Frontend logic:** Modular JS files (`config.js`, `api.js`, `auth.js`, `app.js`, `common.js`, `home.js`)
- **Hosting:** Vercel (static output from `frontend/` via `vercel.json`)

### Backend (Optional / C++ API)
- **Language:** C++17
- **Framework:** Crow (`crow_all.h`, header-only C++ web framework)
- **Build system:** CMake
- **Server:** Crow multithreaded HTTP server (configurable `PORT` / `APP_PORT`)
- **API structure:** Routes + controllers + services + middleware + models
- **Core routes:** Auth, public, admin, donor, receiver, and DSA routes
- **Middleware:** CORS middleware and auth middleware

### Database & Backend Services
- **Database:** Supabase (PostgreSQL)
- **Schema:** SQL-based schema with migrations/policies (`database/schema.sql`, `database/rls_policies.sql`, `supabase/migrations/`)
- **Main tables/entities:** `profiles`, `donors`, `receivers`, `donations` (with supporting enums/status types)
- **Security:** Row Level Security (RLS) policies for Supabase tables
- **Supabase features used:** Auth, PostgREST/database access, project URL + publishable/anon key configuration (Storage/RLS-ready setup)

### Authentication
- **Provider:** Supabase Auth
- **Methods:** Email/password sign-up & sign-in, Google OAuth sign-in
- **Auth flows:** Password reset, auth callback handling, session persistence/refresh (access & refresh tokens)
- **Authorization model:** Role-based access (`admin`, `donor`, `receiver`) with profile/verification status stored in database
- **Frontend integration:** Supabase Auth REST endpoints via `frontend/js/api.js` (direct Supabase mode when no custom backend is configured)
- **Backend integration (optional):** C++ API auth routes/services with token-based request handling

## Libraries / Dependencies / Tools

### Frontend
- Supabase Auth/REST endpoints (via browser `fetch`)
- No npm package build dependency required for the static frontend

### C++ Backend
- **Crow** - C++ web framework (header-only)
- **libcurl** - HTTP client for Supabase/API communication
- **OpenSSL** - cryptography/base64/JWT-related utilities
- **nlohmann/json** - JSON parsing/serialization (header-only)
- **asio** - networking support (header-only dependency in setup)
- **CMake** - build configuration
- **vcpkg/toolchain (project setup compatible)** - dependency management for C++ libraries

### Dev / Deployment Tools
- **Git & GitHub** - source control
- **Vercel** - frontend deployment
- **Supabase Dashboard/SQL Editor** - database, auth, and policy management

## Concepts Used

- Role-based authentication and access control (Donor / Receiver / Admin)
- REST API design (C++ Crow routes)
- MVC-style backend separation (routes, controllers, services, middleware, models)
- Supabase/PostgreSQL relational data modeling
- Row Level Security (RLS) and secure client-side key usage (anon/publishable key only)
- Session/token handling and OAuth redirect flow
- CORS handling for API communication
- Demo mode fallback when Supabase/backend is not configured
- Data Structures & Algorithms (DSA) module/visual lab (Graph, Hash Table, Linked List, Priority Queue, Queue, Stack, Searching, Sorting)

## Project Structure (High Level)

```text
Zero-Hunger/
├── frontend/            # Static web app (HTML/CSS/JS)
├── backend/             # Optional C++ Crow API (routes, services, controllers, middleware)
├── database/            # SQL schema and RLS policies
├── supabase/            # Supabase migrations/config
├── docs/                # Setup and deployment docs
├── tests/               # DSA/tests
├── CMakeLists.txt       # C++ build configuration
└── vercel.json          # Vercel static deployment config
```

## Setup (Vercel + Supabase)

### 1) Supabase Setup
1. Create a Supabase project.
2. In SQL Editor, run:
   - `database/schema.sql`
   - `database/rls_policies.sql`
3. In **Authentication > URL Configuration** set:
   - Site URL: `https://YOUR-VERCEL-APP.vercel.app`
   - Redirect URLs:
     - `https://YOUR-VERCEL-APP.vercel.app/auth-callback.html`
     - `https://YOUR-VERCEL-APP.vercel.app/reset-password.html`
4. (For Google sign-in) Enable Google in **Authentication > Providers > Google** and add OAuth credentials.
5. Copy your project values from **Project Settings > API**:
   - Project URL
   - `anon` / publishable key

### 2) Configure Frontend
Open `frontend/js/config.js` and set:

```js
var SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
var SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_PUBLIC_KEY';
```

> Use only the anon/publishable key in frontend. Never expose the `service_role` key.

### 3) Deploy on Vercel
- Import the GitHub repository into Vercel
- **Root Directory:** repository root (`.`)
- **Framework Preset:** Other
- **Build Command:** none
- Output directory is handled by `vercel.json` (`outputDirectory: "frontend"`)

## Optional: Run C++ Backend Locally

The C++ backend is optional for Vercel + Supabase mode, but available for API/DSA/backend workflows.

```bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build
```

Configure backend environment using `.env` (see `.env.example`) for Supabase URL/keys and app settings.

## Notes

- Core auth and frontend deployment work with **Vercel + Supabase only**.
- Some dashboard/data features may depend on backend/Supabase table implementations depending on configuration.
- For local frontend preview, serve `frontend/` with a static server.

## Troubleshooting

- **Google login fails:** Verify Google provider is enabled in Supabase and redirect URL exactly matches `https://YOUR-VERCEL-APP.vercel.app/auth-callback.html`.
- **"Supabase is not configured":** Check `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `frontend/js/config.js`.
- **Unstyled page on Vercel:** Deploy from repository root so `vercel.json` is used.
