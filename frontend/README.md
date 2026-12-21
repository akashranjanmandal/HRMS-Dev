# Xetalabs HRMS — frontend

Next.js 15 / React 19 / Tailwind CSS 4 / TypeScript. This is the frontend
for the Xetalabs HRMS backend (FastAPI) in `../backend`. It is a
**completely separate project** from the sibling AVFU HRMS frontend at
`../../frontend` — no shared code, no shared config, different backend
port. See `../CLAUDE.md` for full backend/architecture context.

## Running it

```bash
npm install
cp .env.example .env.local   # only needed if the backend isn't on the default port
npm run dev
```

Open http://localhost:3000 — it redirects to `/login`.

The backend must be running separately:

```bash
cd ../backend
source venv/bin/activate
uvicorn app.main:app --reload --port 8010
```

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8010` | Base URL of the FastAPI backend. **8010, not 8002** — AVFU's backend uses 8002, so both stacks can run side by side. |

## Deploy on Netlify

Import this repository. `netlify.toml` holds the build settings. Set
`NEXT_PUBLIC_API_BASE_URL` to the backend's address first: it is built into the
files, so changing it needs a new deploy. Then set the backend's `CORS_ORIGINS`
to the Netlify address.

## Folder layout

```
src/
├── app/
│   ├── layout.tsx            Root layout: fonts, <AuthProvider>
│   ├── page.tsx               "/" — redirects to /login or /dashboard
│   ├── globals.css            Tailwind 4 @theme block with the Xetalabs tokens
│   ├── login/page.tsx         Two-step sign-in: email+password, then email OTP
│   └── (app)/                 Authenticated route group
│       ├── layout.tsx          App shell: desktop sidebar / mobile bottom
│       │                        tab bar, both driven by src/components/nav.ts
│       │                        and gated per item by useAuth().hasPermission()
│       ├── dashboard/
│       ├── attendance/
│       ├── leave/
│       ├── recruitment/        (covers onboarding too, for now)
│       ├── payroll/
│       ├── appraisal/
│       ├── assets/
│       ├── approvals/
│       ├── reports/
│       ├── employees/          Employee directory
│       └── admin/              Users / roles / workflow config
├── components/
│   ├── nav.ts                  Single source of truth for nav items + the
│   │                            permission code each one requires
│   └── Logo, GlobalSearch, Notifications, FieldActivity
└── lib/
    ├── api.ts                  fetch wrapper: NEXT_PUBLIC_API_BASE_URL base,
    │                            attaches the JWT from localStorage, redirects
    │                            to /login on 401
    └── auth.tsx                 AuthProvider / useAuth(): current user +
                                  permissions from GET /api/auth/me, plus
                                  hasPermission()/hasAnyPermission()
```

## Field app (`/field`)

An installable web app (Add to Home Screen) for staff who work without a
network. `src/lib/field.ts` keeps records in IndexedDB and sends them to
`POST /api/field/events`; `public/sw.js` keeps the page opening offline.
The service worker runs only in production builds, and phones need HTTPS
for it, the camera and location.

## Design system

Colours, type sizes and shared classes live in `src/app/globals.css`. Light
and dark follow the device setting. Logos in `public/` are cropped from
xetalabs.com.
