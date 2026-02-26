# PRD — POLYFORM (Qatar 3D Printing Service)

## Original Problem Statement
Build a production-ready, premium website + backend app for POLYFORM with:
- Public marketing pages
- Professional multi-step quote flow (STL/3MF upload + options + contact details + review)
- Real backend storage/database
- Admin dashboard for secure order management, filtering, status updates, signed file download, and CSV export
- Inventory toggles that immediately affect quote form
- Email notifications on new submission
- Security (file validation, private storage, rate limiting/basic bot protection)

## Architecture Decisions
- **Frontend:** React + React Router + Tailwind + shadcn-style UI components, mobile-first premium theme (navy/white/orange).
- **Backend:** FastAPI REST API.
- **Data/Auth/Storage:** Supabase (Postgres + Auth + private Storage signed URLs).
- **Email:** Resend integration.
- **Security controls:**
  - File extension + size validation
  - In-memory rate limit on quote submit
  - Honeypot field for basic bot protection
  - Admin bearer token checks via Supabase user lookup
- **Schema delivery:** SQL migration file for Supabase at `/app/backend/sql/supabase_schema.sql`.

## What’s Implemented
1. **Public site pages**
   - Home: Hero, About, How it works, Materials, FAQ, Contact
   - Terms page
   - Privacy page
2. **Quote flow**
   - 7-step flow with progress indicator
   - File upload zone (.STL/.3MF)
   - Quantity/material/infill/color/details/review
   - Live order summary card
   - Confirmation with order short code and optional WhatsApp click-to-chat link
3. **Backend APIs**
   - Public inventory fetch
   - Public quote submission with multipart upload
   - Admin login + me
   - Orders list/detail/update
   - Signed file URL endpoint
   - CSV export endpoint
   - Inventory toggle endpoints
   - Health endpoint
4. **Admin dashboard**
   - Admin login page
   - Dashboard with filters/search/date range
   - Orders table + pagination
   - Inventory toggles (materials/colors)
   - Order detail page: status updates, quote price, internal notes, download file
5. **Reliability improvements**
   - Missing Supabase config now returns sanitized `503 Service temporarily unavailable` (no env-name leakage)
   - Admin login includes visible inline error message
6. **Docs & setup**
   - README fully updated with setup/env/API details
   - Supabase schema SQL added

## Prioritized Backlog
### P0 (Must do next)
- Add real Supabase credentials and create private bucket in project
- Run SQL schema in Supabase and seed/create admin auth user
- Add real Resend key + sender and verify transactional email delivery
- Execute full E2E happy-path tests for submit quote → admin processing

### P1 (High value)
- Compute STL/3MF dimensions/volume/estimated weight server-side
- Add stronger rate-limit backend store (Redis) for production scaling
- Add optional CAPTCHA/Turnstile toggle for higher bot protection
- Add audit log trail for admin status/price changes

### P2 (Enhancements)
- Admin analytics KPIs (conversion, lead time, material demand)
- Bulk status updates and batch exports
- File preview support for selected model formats
- Multi-admin role levels and permission matrix

## Next Tasks
1. Wire real Supabase + Resend env values.
2. Run Supabase SQL migration and create admin user.
3. Validate full production flow with real submit + signed download + email notifications.
4. Add model geometry analysis pipeline for automated dimension/weight estimates.
