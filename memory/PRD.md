# POLYFORM - 3D Printing Service (Qatar)

## Problem Statement
Build a production-ready website and backend for "POLYFORM," a Qatar-based 3D printing service with an Apple-like minimal design.

## Tech Stack
- **Frontend:** React, Tailwind CSS, shadcn/ui, react-router, zustand, @react-three/fiber
- **Backend:** FastAPI (Python), Pydantic, JWT auth
- **Database:** MongoDB (Motor async driver)
- **3D Processing:** trimesh

## What's Implemented
- Public website: Hero, How it Works, Materials, FAQ, Contact sections
- Multi-step Get Quote flow with 3D file upload (.STL, .3MF, .OBJ, .STEP)
- Free-rotating 3D model viewer
- Live price estimate based on admin-configurable formula
- "Print Strength" labels instead of infill %
- Admin dashboard (JWT-secured, mobile-responsive): orders, materials CRUD, global pricing, gallery
- Public gallery/portfolio page
- CSV export, file download from admin
- Rate limiting on quote submissions

## Completed (Latest)
- **Feb 2026:** Fixed .3mf large file analysis bug — async thread processing, 120s frontend timeout, improved error handling

## Backlog
- **P1:** Email notifications (Resend — deferred by user)
- **P1:** Admin order status management (Printing, Shipped, etc.)
- **P2:** Terms of Service / Privacy Policy pages
- **P2:** Rate limiting / CAPTCHA on quote form
- **P2:** Tech stack discussion (MongoDB vs Postgres)

## Key Credentials
- Admin: admin@polyform.qa / admin123

## Architecture
```
/app/backend/server.py     — All API logic
/app/frontend/src/pages/   — HomePage, QuotePage, GalleryPage, Admin/*
/app/frontend/src/lib/api.js — API client
/app/frontend/src/components/features/ — FileUploadZone, ModelViewer3D, SiteHeader
```
