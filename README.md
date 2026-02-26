# POLYFORM — 3D Printing Quote Platform

Production-ready marketing website + quote intake flow + admin operations dashboard for a Qatar-based 3D printing service.

## Implemented Features

### Public Website
- Premium brand homepage (hero, about, how it works, materials, FAQ, contact)
- Quote flow embedded on Home (`#quote`) so **Get Quote** buttons scroll directly to the quotation section
- Terms and Privacy pages
- Mobile-first responsive layout

### Quote Flow (Multi-step)
- 7-step quote flow with progress indicator
- File upload (.STL / .3MF) with drag-drop and validation
- In-browser 3D model preview after upload
- Model geometry analysis (dimensions + volume)
- Live pre-submit price estimate based on material, infill, quantity, and model volume
- Quantity, material, infill, color, customer details, review
- Live order summary card
- Confirmation screen with order short code + optional WhatsApp deep link

### Backend API
- FastAPI REST endpoints under `/api`
- Quote submission endpoint with:
  - File type and file size validation
  - Basic anti-bot honeypot field
  - In-memory rate limiting per IP
- Model analysis endpoint (`/api/public/analyze-model`) for volume + dimensions + estimate
- Supabase integration placeholders for:
  - Postgres order persistence
  - Private storage upload
  - Signed URL generation for admin download
  - Admin authentication via Supabase Auth
- Resend integration placeholder for admin/customer transactional emails

### Admin Dashboard
- Admin login screen
- Orders list with status/material/date/search filters
- CSV export
- Order detail screen (status, quote price, internal notes, file download via signed URL)
- Inventory availability toggles for materials and colors

---

## Project Structure

```bash
/app
├── backend/
│   ├── server.py
│   ├── requirements.txt
│   ├── .env
│   └── sql/supabase_schema.sql
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   ├── components/features/
│   │   ├── components/layout/
│   │   └── lib/
└── README.md
```

---

## Required Environment Variables

### Backend (`/app/backend/.env`)

Keep existing variables and add:

```env
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=polyform-orders

ADMIN_EMAIL=
ADMIN_EMAILS=
ADMIN_NOTIFICATION_EMAIL=
POLYFORM_WHATSAPP=

RESEND_API_KEY=
SENDER_EMAIL=onboarding@resend.dev

MAX_UPLOAD_MB=75
QUOTE_RATE_LIMIT_PER_HOUR=8
```

### Frontend (`/app/frontend/.env`)
Already configured with:

```env
REACT_APP_BACKEND_URL=...
```

Do not remove this key.

---

## Supabase Setup

1. Create a Supabase project.
2. Create a **private** storage bucket matching `SUPABASE_STORAGE_BUCKET` (default: `polyform-orders`).
3. Run SQL from:

```bash
/app/backend/sql/supabase_schema.sql
```

4. Create at least one admin auth user in Supabase Auth.
5. Add that user email to `ADMIN_EMAIL` or `ADMIN_EMAILS`.

---

## Resend Setup

1. Create API key in Resend dashboard.
2. Set `RESEND_API_KEY`.
3. Set sender (`SENDER_EMAIL`) and admin notification target (`ADMIN_NOTIFICATION_EMAIL`).

---

## Run / Development

Services are managed by supervisor in this environment:

```bash
sudo supervisorctl restart backend
sudo supervisorctl restart frontend
```

---

## API Overview

### Public
- `GET /api/public/inventory`
- `POST /api/public/analyze-model` (multipart form)
- `POST /api/public/orders` (multipart form)

### Admin
- `POST /api/admin/login`
- `GET /api/admin/me`
- `GET /api/admin/orders`
- `GET /api/admin/orders/{order_id}`
- `PATCH /api/admin/orders/{order_id}`
- `GET /api/admin/orders/{order_id}/download-url`
- `GET /api/admin/orders-export.csv`
- `GET /api/admin/inventory`
- `PATCH /api/admin/inventory/materials/{material_name}`
- `PATCH /api/admin/inventory/colors/{color_name}`

---

## Notes
- If Supabase credentials are not set, integration routes return `503 Service temporarily unavailable` safely.
- Uploaded files are intended to remain private; admin downloads are signed and time-limited.
- Estimation formula:
  - Handling fee: **15 QAR**
  - Setup fee: **15 QAR** for PLA/ASA, **40 QAR** for PC/PA12-CF/TPU
  - Material rates: **80 QAR/kg PLA**, **100 QAR/kg ASA**, **120 QAR/kg others**
  - Final estimate = `(handling + setup + material_cost) × 1.5`
