# POLYFORM - 3D Printing Service (Qatar)

## Problem Statement
Build a production-ready website and backend for "POLYFORM," a Qatar-based 3D printing service with an Apple-like minimal design.

## Tech Stack
- **Frontend:** React, Tailwind CSS, shadcn/ui, react-router, zustand, @react-three/fiber
- **Backend:** FastAPI (Python), Pydantic, JWT auth
- **Database:** MongoDB (Motor async driver)
- **3D Processing:** trimesh
- **Email:** Resend (transactional emails)

## What's Implemented
- Public website: Hero, How it Works (3-step with arrows), Materials, FAQ, Contact sections
- Simplified 2-step Get Quote flow (was 7 steps)
  - Step 1: Upload file + Material + Color + Quantity + Advanced (Print Strength)
  - Step 2: Contact info (WhatsApp, Email, Notes) + Submit
- Smart defaults: PLA pre-selected, first color auto-selected
- Print Strength hidden behind "Advanced Options" toggle
- Large prominent price display (dark card, orange text)
- Sticky submit buttons on mobile
- Better success screen with clear next steps
- 3D model viewer (skips preview for large files on mobile)
- Print bed size limit: 305 × 320 × 325 mm
- Admin dashboard (JWT-secured, mobile-responsive): orders, materials CRUD, global pricing, gallery
- Public gallery/portfolio page
- Mobile hamburger navigation menu
- Email notifications via Resend on quote submissions
- Pricing formula: (Handling Fee + Setup Fee) × Qty + (Material Cost × Margin Multiplier)
- No shipping fee (removed per user request)

## Completed (Latest Session)
- Fixed .3mf large file analysis bug (async thread processing)
- Mobile file preview limits (5MB mobile / 30MB desktop)
- Simplified process steps from 5 to 3 with bigger/bolder arrows
- Updated hero subheading copy
- Mobile hamburger menu with Gallery link
- WhatsApp: +974 6671 1805, Email: info@polyform.qa
- Smooth scroll for anchor navigation
- Removed shipping fee from entire system
- Pricing: handling + setup fees now scale with quantity
- Public settings endpoint for frontend price accuracy
- Full UX overhaul: 2-step form, smart defaults, big price, sticky submit
- Email notifications via Resend

## Backlog
- **P1:** Admin order status management (Printing, Shipped, etc.) + internal notes
- **P2:** Terms of Service / Privacy Policy pages
- **P2:** Rate limiting / CAPTCHA improvements
- **P2:** Tech stack discussion (MongoDB vs Postgres)

## Key Credentials
- Admin: admin@polyform.qa / admin123
- Resend API key in backend/.env

## Architecture
```
/app/backend/server.py     — All API logic + email notifications
/app/frontend/src/pages/   — HomePage, QuotePage (2-step), GalleryPage, Admin/*
/app/frontend/src/lib/api.js — API client
/app/frontend/src/components/ — features/ (FileUploadZone, ModelViewer3D), layout/ (SiteHeader, SiteFooter)
```
