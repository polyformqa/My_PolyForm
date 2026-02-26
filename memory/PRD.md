# PRD — POLYFORM (Qatar 3D Printing Service)

## Original Problem Statement
Build a production-ready website + backend app for POLYFORM with:
- Public marketing pages
- Multi-step quote flow for STL/3MF
- Cloud-stored uploads + structured order metadata
- Admin dashboard with secure management workflows

## User Follow-up Requirements Implemented
1. Get Quote should stay on Home and scroll to quote section.
2. Remove hero red image.
3. Uploaded model must be viewable.
4. Read file volume before submit and estimate price.
5. Pricing formula:
   - Handling: 15 QAR
   - Setup: 15 QAR (PLA/ASA), 40 QAR (others)
   - Material rates: PLA 80/kg, ASA 100/kg, others 120/kg
   - Add 50% margin to total
   - Densities used (user approved): PLA 1.24, ASA 1.07, PC 1.20, PA12-CF 1.10, TPU 1.21 g/cm³

## Architecture Decisions
- Frontend: React + React Router + Tailwind + shadcn-style components
- Backend: FastAPI
- DB/Auth/Storage: Supabase (private bucket + signed URLs)
- Email: Resend
- 3D analysis: `trimesh` on backend
- 3D preview: `three.js` in browser (STL/3MF)

## What’s Implemented
### Public UX
- Home page contains embedded quote flow (`#quote`) and all Get Quote CTAs scroll to it
- Hero red image removed
- Existing About/How it works/Materials/FAQ/Contact kept

### Quote Flow Enhancements
- 7-step flow retained
- File upload now triggers backend geometry analysis endpoint (`/api/public/analyze-model`)
- In-browser 3D model preview rendered after upload
- Live summary now shows:
  - dimensions
  - volume
  - estimated weight
  - estimated price
- Pre-submit pricing shown and updated from selected material/infill/quantity

### Backend Enhancements
- Added STL/3MF mesh analysis with dimensions + computed volume
- Added pricing calculation utility implementing requested formula
- Added analysis endpoint for pre-submit estimates
- On submit, backend recomputes analysis/pricing and stores:
  - computed_dimensions_x/y/z
  - computed_volume
  - estimated_weight_g
  - estimated_price_qar
- CSV export now includes estimated price/weight/volume columns

### Schema / Docs
- Updated Supabase SQL schema to include `estimated_price_qar`
- README updated for embedded quote flow, model analysis endpoint, and pricing formula

## Prioritized Backlog
### P0
- Add real Supabase credentials and run schema migration in Supabase SQL editor
- Create/verify private storage bucket and admin auth account
- Add real Resend credentials and validate email deliveries
- Full live E2E test (submit + admin processing + signed download)

### P1
- Improve 3MF parsing robustness for very complex/multi-object files
- Add optional cache for repeated model analysis (same file hash)
- Better UX when inventory endpoint is unavailable (service status hint)

### P2
- Admin analytics (conversion, material usage, lead time)
- Geometry-based auto quote tiers by print profile
- Multi-role admin permissions and audit trail

## Next Tasks
1. Plug in Supabase/Resend production credentials.
2. Run `/app/backend/sql/supabase_schema.sql` in Supabase.
3. Validate full happy path from Home quote submit to Admin dashboard actions.
4. Add advanced geometry validation + pricing tolerance controls.
