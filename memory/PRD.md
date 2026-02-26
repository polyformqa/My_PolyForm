# POLYFORM - 3D Printing Quote Service

## Product Overview
POLYFORM is a Qatar-based 3D printing service website that allows customers to upload 3D models, get instant price estimates, and submit quote requests. Admins can manage orders and inventory through a secure dashboard.

## Tech Stack
- **Frontend**: React, Tailwind CSS, shadcn/ui, react-three-fiber (3D viewer)
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **Authentication**: JWT (for admin)
- **File Storage**: Local filesystem

## Core Features

### Public Website
- [x] Homepage with hero section including "How It Works" visual flow (Upload → Configure → Submit → Print → Deliver)
- [x] Qatar flag emoji next to "Qatar"
- [x] POLYFORM logo in header
- [x] Multi-step quote form with bold section titles
- [x] 3D file upload (.STL, .3MF) with drag/drop
- [x] 3D model viewer with real-time color preview (default: White)
- [x] Live price estimation with disclaimer above Order Summary card
- [x] Material selection ordered: PLA → ASA → PC → TPU → PA12-CF
- [x] Material-dependent color options
- [x] Dynamic material descriptions from backend (admin-managed)
- [x] Print Strength selection: Standard, Strong, Solid (no percentages)
- [x] Contact form: WhatsApp mandatory with +974 default, Email optional
- [x] Quote submission with order confirmation
- [x] Terms of Service page
- [x] Privacy Policy page
- [x] Admin link in footer

### Pricing Formula
```
Total = Handling Fee + Shipping Fee + Setup Fee + (Material Cost × Margin Multiplier)
```

### Admin Dashboard
- [x] Secure admin login with JWT authentication
- [x] Orders list with pagination
- [x] Filter orders by status, material, date range
- [x] Search orders by email, WhatsApp, order code
- [x] Order detail view with all information
- [x] Update order status (NEW, REVIEWING, QUOTED, etc.)
- [x] Add quoted price and internal notes
- [x] Download uploaded 3D files
- [x] CSV export of orders
- [x] Logout functionality

### Materials & Pricing Management
- [x] Global pricing settings (handling fee, shipping fee, margin multiplier)
- [x] Add/remove materials with description and "best for" fields
- [x] Edit material pricing (price per kg, setup fee)
- [x] Edit material properties (density, description, best for)
- [x] Toggle material availability
- [x] Material-dependent colors (each material has its own color set)
- [x] Add/remove colors per material
- [x] Toggle color availability per material

### Gallery / Portfolio
- [x] Admin gallery management (upload photos with titles)
- [x] Public gallery page at /gallery
- [x] Gallery link in site header navigation
- [x] Gallery button in admin dashboard

### File Format Support
- [x] STL and 3MF files (full analysis + 3D preview)
- [x] OBJ files (full analysis + 3D preview)
- [x] STEP/STP files (upload accepted, manual quoting, no 3D preview)

### 3D Model Viewer
- [x] Free rotation on all axes (no plane restriction)
- [x] Color preview matching selected material color

## API Endpoints

### Public
- `GET /api/` - API root
- `GET /api/health` - Health check
- `GET /api/public/inventory` - Get available materials with colors, descriptions, best_for
- `POST /api/public/analyze-model` - Upload & analyze 3D file (.STL, .3MF, .OBJ, .STEP)
- `POST /api/public/orders` - Submit quote request
- `GET /api/public/gallery` - Get all gallery items
- `GET /api/gallery/images/{filename}` - Serve gallery image

### Admin (JWT Protected)
- `POST /api/admin/login` - Admin authentication
- `GET /api/admin/me` - Get current admin profile
- `GET /api/admin/orders` - List orders with filters
- `GET /api/admin/orders/{id}` - Get order details
- `PATCH /api/admin/orders/{id}` - Update order
- `GET /api/admin/orders/{id}/download-url` - Get file download URL
- `GET /api/admin/files/{order_id}/{filename}` - Download file
- `GET /api/admin/orders-export.csv` - Export orders as CSV
- `GET /api/admin/inventory` - Get full inventory with pricing
- `GET /api/admin/settings` - Get global pricing settings
- `PATCH /api/admin/settings` - Update global pricing settings
- `GET /api/admin/materials` - List all materials
- `POST /api/admin/materials` - Create new material (with description, bestFor)
- `PATCH /api/admin/materials/{name}` - Update material (with description, bestFor)
- `DELETE /api/admin/materials/{name}` - Delete material
- `POST /api/admin/materials/{name}/colors` - Add color to material
- `PATCH /api/admin/materials/{name}/colors/{color}` - Toggle color
- `DELETE /api/admin/materials/{name}/colors/{color}` - Remove color
- `POST /api/admin/gallery` - Upload gallery item (title + image)
- `GET /api/admin/gallery` - List gallery items
- `DELETE /api/admin/gallery/{id}` - Delete gallery item

## Database Schema (MongoDB)

### admins collection
```json
{
  "email": "admin@polyform.qa",
  "password_hash": "bcrypt_hash",
  "created_at": "ISO8601"
}
```

### materials collection
```json
{
  "name": "PLA",
  "density": 1.24,
  "price_per_kg": 80.0,
  "setup_fee": 15.0,
  "available": true,
  "description": "Best for prototypes and concept models.",
  "best_for": "Visual prototypes, display parts, fit checks",
  "colors": [
    {"name": "White", "available": true},
    {"name": "Black", "available": true}
  ],
  "created_at": "ISO8601",
  "updated_at": "ISO8601"
}
```

### settings collection
```json
{
  "key": "global",
  "handling_fee": 15.0,
  "shipping_fee": 0.0,
  "margin_multiplier": 1.5,
  "infill_base_solid_ratio": 0.22,
  "updated_at": "ISO8601"
}
```

### orders collection
```json
{
  "id": "uuid",
  "order_short_code": "PF-XXXXXXX",
  "created_at": "ISO8601",
  "status": "NEW|REVIEWING|QUOTED|APPROVED|IN_PRINT|READY|DELIVERED|CANCELED",
  "customer_email": "string",
  "customer_whatsapp": "string",
  "quantity": "int",
  "material": "PLA|ASA|PC|PA12-CF|TPU",
  "infill_percent": "20|50|100",
  "color": "string",
  "notes": "string",
  "file_original_name": "string",
  "file_storage_path": "string",
  "computed_volume": "float",
  "computed_dimensions_x/y/z": "float",
  "estimated_weight_g": "float",
  "estimated_price_qar": "float",
  "quoted_price_qar": "float|null",
  "internal_notes": "string|null",
  "last_updated_at": "ISO8601"
}
```

## Default Admin Credentials
- Email: `admin@polyform.qa`
- Password: `admin123`

## Environment Variables
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=polyform
ADMIN_EMAIL=admin@polyform.qa
ADMIN_PASSWORD=admin123
JWT_SECRET=your-secret-key
MAX_UPLOAD_MB=75
QUOTE_RATE_LIMIT_PER_HOUR=8
```

## Pending/Future Tasks

### P1 - Email Notifications
- [ ] Email notifications (Resend) for admin and customer on quote submission (user deferred, needs API key)

### P2 - Future Enhancements
- [ ] Rate limiting improvements
- [ ] Bot protection (hCaptcha)
- [ ] Admin user management (add/remove admins)
- [ ] Admin order management enhancements (status updates UI improvements)

## File Structure
```
/app/
├── backend/
│   ├── .env
│   ├── requirements.txt
│   ├── server.py
│   ├── uploads/
│   └── tests/
│       ├── test_admin_api.py
│       └── test_p0_material_fields.py
├── frontend/
│   ├── .env
│   ├── package.json
│   └── src/
│       ├── App.js
│       ├── components/
│       │   ├── features/
│       │   ├── layout/
│       │   │   ├── SiteHeader.jsx
│       │   │   └── SiteFooter.jsx
│       │   └── ui/
│       ├── lib/
│       │   ├── api.js
│       │   ├── constants.js
│       │   └── utils.js
│       └── pages/
│           ├── AdminDashboardPage.jsx
│           ├── AdminLoginPage.jsx
│           ├── AdminMaterialsPage.jsx
│           ├── AdminOrderDetailPage.jsx
│           ├── HomePage.jsx
│           ├── PrivacyPage.jsx
│           ├── QuotePage.jsx
│           └── TermsPage.jsx
└── memory/
    └── PRD.md
```

## Testing
- Backend: pytest suites in `/app/backend/tests/`
- Test reports: `/app/test_reports/`
