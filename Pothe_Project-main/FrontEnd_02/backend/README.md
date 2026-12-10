# Pothe (পথে) Backend API

Serverless-ready REST API (`v1`) built with **Node.js + Express + TypeScript + Mongoose (MongoDB Atlas) + Firebase Admin SDK**, designed to deploy directly to **Vercel** from the `/backend` root directory.

---

## 1. Prerequisites
- **Node.js**: `>= 20.0.0` (tested with Node 22)
- **MongoDB Atlas** cluster URI (or local MongoDB instance)
- **Firebase Project** with Email/Password & Phone/OTP Auth enabled and a Service Account key generated (copy values into env vars; **never commit the JSON file**)

---

## 2. Environment Variables

Copy `.env.example` to `.env` locally and set the same variables in **Vercel Dashboard → Project Settings → Environment Variables**.

| Variable | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `production`, or `test` |
| `PORT` | No | `4000` | Local HTTP port for `npm run dev` (ignored on Vercel) |
| `MONGODB_URI` | **Yes** | — | MongoDB Atlas connection string (`mongodb+srv://...`) |
| `FIREBASE_PROJECT_ID` | **Yes** | — | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | **Yes** | — | Service account client email |
| `FIREBASE_PRIVATE_KEY` | **Yes** | — | Service account private key (preserve `\n` escapes; code normalizes `\\n` → `\n`) |
| `CORS_ORIGINS` | **Yes** | — | Comma-separated allowed origins (web portal + Capacitor origins `capacitor://localhost,http://localhost`) |
| `CRON_SECRET` | **Yes** (prod) | `""` | Bearer secret guarding `/api/cron/aggregate-reports` |
| `GOOGLE_MAPS_API_KEY` | No | `""` | Optional Google Distance Matrix API key; deterministic historical fallback runs if empty |
| `COUNT_GRACE_WINDOW_SECONDS` | No | `300` | Window during which only submitting checker may correct/void a count |
| `ANOMALY_CAPACITY_PERCENT` | No | `120` | Threshold above which counts set `anomaly: true` (flagged, not rejected) |
| `MAX_CAPACITY_PERCENT` | No | `300` | Hard validation ceiling above which count submissions are rejected (`400 CAPACITY_EXCEEDED`) |
| `ALLOWED_PHOTO_HOSTS` | No | `firebasestorage.googleapis.com,storage.googleapis.com` | Comma-separated HTTPS host allowlist for complaint `photoUrl` |
| `SEED_GOV_EMAIL` | No | `planning@dtca.gov.bd` | Initial government email used by `npm run seed` |
| `SEED_GOV_PASSWORD` | No | `PotheDemo#2026` | Initial seed password used by `npm run seed` |

If any required variable is missing at startup, the API fails fast with a message listing **only the variable names** (never values).

---

## 3. Authentication & Login ID Mapping Rule

All protected routes require `Authorization: Bearer <firebaseIdToken>`, verified via Firebase Admin SDK (`verifyIdToken(token, true)`).

- **Canonical Roles** (stored as Firebase custom claim `role` AND mirrored in MongoDB `users`):
  - `passenger` — auto-provisioned on first `POST /api/v1/auth/session` call.
  - `checker`, `bus_owner`, `government` — created **only** by an authenticated `government` user via `POST /api/v1/users`.
- **Login ID → Firebase Email Mapping**:
  - Inputs **without `@`** (bare staff/portal IDs) must match `^[A-Za-z0-9_-]{3,32}$`, are lowercased, and mapped to `<id>@pothe.local` (e.g., `CHK-8801` → `chk-8801@pothe.local`).
  - Inputs **containing `@`** are lowercased and passed to Firebase as-is (e.g., `planning@dtca.gov.bd`, `rafiqul@thikanabus.com`).

---

## 4. Local Setup & Seed Script

```bash
cd backend
npm install
cp .env.example .env
# Fill MONGODB_URI, FIREBASE_*, CORS_ORIGINS, CRON_SECRET in .env

# 1. Create MongoDB Atlas indexes, apply $jsonSchema validators, and verify explain() plans
npm run db:indexes

# 2. Seed initial Firebase accounts, 2 routes, 10 GeoJSON checkpoints, 20 buses, 6 months of counts & rollups
npm run db:seed

# 2. Start local dev server (uses src/server.ts -> app.listen)
npm run dev

# 3. Run automated tests (Vitest + Supertest + mongodb-memory-server)
npm test

# 4. Build, lint, and regenerate OpenAPI spec
npm run build && npm run lint && npm run openapi:generate
```

---

## 5. Vercel Serverless Deployment

1. Import the repository into Vercel and set **Root Directory** to `backend`.
2. Add all required environment variables from Section 2 in the Vercel Project Settings.
3. Deploy. `vercel.json` routes all requests (`/(.*)`) to `/api/index` (`api/index.ts`) and schedules `/api/cron/aggregate-reports` once daily at `02:00 UTC`.
4. Verify deployment:
   - `GET https://<your-backend>.vercel.app/api/health` → `{ "success": true, "data": { "status": "ok", "database": "connected" } }`
   - Open `https://<your-backend>.vercel.app/api/docs` for live Swagger UI documentation (`openapi.json`).

---

## 6. Pointing the Frontends to the API Base URL

In each frontend (`apps/passenger-app`, `apps/checker-app`, `web/admin-portal`), define `VITE_API_BASE_URL` in `.env.local` (for dev) or `.env.production` (for Capacitor APK builds & web deploys):

- **Local Dev**: `VITE_API_BASE_URL=http://localhost:4000/api/v1`
- **Production (Vercel)**: `VITE_API_BASE_URL=https://<your-backend>.vercel.app/api/v1`

Ensure `CORS_ORIGINS` on the backend includes:
- Admin portal URL (`http://localhost:5175` or `https://<admin>.vercel.app`)
- Passenger/Checker dev URLs (`http://localhost:5173`, `http://localhost:5174`)
- Capacitor native origins (`capacitor://localhost`, `http://localhost`)
