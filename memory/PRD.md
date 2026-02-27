# POLYFORM - 3D Printing Service (Qatar)

## Problem Statement
Build a production-ready website and backend for "POLYFORM," a Qatar-based 3D printing service (by White Grain) with an Apple-like minimal design.

## Tech Stack
- **Frontend:** React, Tailwind CSS, shadcn/ui, react-router, zustand, Three.js
- **Backend:** FastAPI (Python), Pydantic, JWT auth
- **Database:** MongoDB (Motor async driver)
- **3D Processing:** trimesh
- **Email:** Resend (transactional notifications)

## What's Implemented
- Public website: Hero, 3-step process (Upload & Configure → Get a Quote → We Print & Deliver), Materials, FAQ, Contact
- Header: POLYFORM logo + "by" + White Grain logo
- Footer: "© 2026 POLYFORM by White Grain"
- Simplified 2-step Get Quote flow:
  - Step 1: Upload file + Material + Color + Quantity + Notes + Advanced (Print Strength)
  - Step 2: Contact info (WhatsApp with fixed +974, Email) + Submit + Back button
- Smart defaults: PLA pre-selected, first color auto-selected
- 3D model viewer (skips preview for large files/mobile/STEP)
- STEP files: "pricing pending review" flow (no 0s shown)
- Print bed size limit: 305 × 320 × 325 mm
- Pricing formula: (Handling + Setup) × Qty + (Material Cost × Margin)
- Pricing scales linearly with quantity
- Live price estimate using real admin settings via /api/public/settings
- Upload progress bar for large files
- Sticky submit buttons on mobile
- WhatsApp floating button (circle with actual WA logo)
- Smooth scroll navigation from any page
- Scroll padding for sticky header
- Email notifications via Resend on new quotes
- Admin dashboard: orders with estimate column, delete orders, materials CRUD, gallery, global pricing
- Mobile responsive: hamburger menu, card layouts
- Gallery/portfolio page (admin-managed)
- Terms of Service & Privacy Policy pages
- Contact: WhatsApp +974 6671 1805, Email info@polyform.qa

## Final QA Status (Feb 2026)
- Backend: All endpoints verified (STL, 3MF, STEP analysis, pricing linearity, admin CRUD, delete)
- Frontend: 100% pass rate on all pages and flows
- Ready for publish

## Backlog
- **P1:** Admin order status management (Printing, Shipped, etc.) + internal notes
- **P2:** Rate limiting / CAPTCHA improvements
- **P2:** Tech stack discussion (MongoDB vs Postgres)

## Key Credentials
- Admin: admin@polyform.qa / admin123
- Resend API key in backend/.env

## Architecture
```
/app/backend/server.py          — All API logic + email notifications
/app/frontend/src/pages/        — HomePage, QuotePage (2-step), GalleryPage, Admin/*, Terms, Privacy
/app/frontend/src/lib/api.js    — API client
/app/frontend/src/components/   — features/ (FileUploadZone, ModelViewer3D, AdminOrdersTable), layout/ (SiteHeader, SiteFooter)
```
