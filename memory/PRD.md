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
- [x] Qatar flag emoji 🇶🇦 next to "Qatar"
- [x] POLYFORM logo in header
- [x] Multi-step quote form with bold section titles
- [x] 3D file upload (.STL, .3MF) with drag/drop
- [x] 3D model viewer with real-time color preview (default: White)
- [x] Live price estimation with disclaimer about beta estimates
- [x] Material selection ordered: PLA → ASA → PC → TPU → PA12-CF
- [x] Material-dependent color options
- [x] Print Strength selection: Standard, Strong, Solid (no percentages)
- [x] Contact form: WhatsApp mandatory with +974 default, Email optional
- [x] Quote submission with order confirmation
- [x] Terms of Service page
- [x] Privacy Policy page

### Pricing Formula
```
Total = (Handling Fee + Setup Fee + Material Cost) * 1.5
- Handling Fee: 15 QAR
- Setup Fee: 15 QAR (PLA/ASA) or 40 QAR (others)
- Material Cost: Weight (kg) * Material Rate
```

### Admin Dashboard (Completed 2025-02-26)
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

### Materials & Pricing Management (Completed 2025-02-26)
- [x] Global pricing settings (handling fee, margin multiplier)
- [x] Add/remove materials
- [x] Edit material pricing (price per kg, setup fee)
- [x] Edit material properties (density)
- [x] Toggle material availability
- [x] Material-dependent colors (each material has its own color set)
- [x] Add/remove colors per material
- [x] Toggle color availability per material

## API Endpoints

### Public
- `GET /api/` - API root
- `GET /api/health` - Health check
- `GET /api/public/inventory` - Get available materials with their colors
- `POST /api/public/analyze-model` - Upload & analyze 3D file
- `POST /api/public/orders` - Submit quote request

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
- `POST /api/admin/materials` - Create new material
- `PATCH /api/admin/materials/{name}` - Update material
- `DELETE /api/admin/materials/{name}` - Delete material
- `POST /api/admin/materials/{name}/colors` - Add color to material
- `PATCH /api/admin/materials/{name}/colors/{color}` - Toggle color
- `DELETE /api/admin/materials/{name}/colors/{color}` - Remove color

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

### P1 - User Feedback Items (from previous session)
- [ ] Keep 3D model viewer visible after clicking "Next" in form
- [ ] Fix weight calculation accuracy
- [ ] Improve Hero section design
- [ ] Fix Home button in navigation
- [ ] Add material descriptions
- [ ] Model color updates when selecting color
- [ ] Format volume to 2 decimal points

### P2 - Future Enhancements
- [ ] Email notifications (SendGrid/Resend) for admin and customer
- [ ] Rate limiting improvements
- [ ] Bot protection (hCaptcha)
- [ ] Admin user management (add/remove admins)

## File Structure
```
/app/
├── backend/
│   ├── .env
│   ├── requirements.txt
│   ├── server.py
│   ├── uploads/           # 3D file storage
│   └── tests/
│       └── test_admin_dashboard.py
├── frontend/
│   ├── .env
│   ├── package.json
│   └── src/
│       ├── App.js
│       ├── components/
│       │   ├── features/  # AdminInventoryPanel, AdminOrderFilters, etc.
│       │   └── ui/        # shadcn components
│       ├── lib/
│       │   ├── api.js
│       │   └── constants.js
│       └── pages/
│           ├── AdminDashboardPage.jsx
│           ├── AdminLoginPage.jsx
│           ├── AdminOrderDetailPage.jsx
│           ├── HomePage.jsx
│           ├── PrivacyPage.jsx
│           └── TermsPage.jsx
└── memory/
    └── PRD.md
```

## Testing
- Backend: 27 tests in `/app/backend/tests/test_admin_dashboard.py`
- All tests passing (pytest)
