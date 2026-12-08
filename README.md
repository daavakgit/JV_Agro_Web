# J&V AGRO INDUSTRIES — Business Management Web Application

**Tagline:** *Rooted in Tradition. Built on Trust.*

A completely independent, production-ready full-stack Enterprise Resource Planning (ERP) web application engineered specifically for tobacco leaf procurement, multi-stage warehouse processing, worker management, weekly salary & advance settlement, Karuppatti sourcing, wholesale sales invoicing, expense ledgers, and live financial reporting.

---

## Project Structure

```text
JV_Agro_Web/
├── backend/              # Node.js, Express.js, TypeScript, Prisma ORM (MongoDB Atlas)
│   ├── prisma/
│   │   └── schema.prisma # Full MongoDB schema (14 core business models)
│   ├── src/
│   │   ├── config/       # Environment configuration
│   │   ├── controllers/  # REST API controllers with Zod validation
│   │   ├── lib/          # Prisma client & resilient DB manager
│   │   ├── middleware/   # JWT Auth, RBAC permissions, Zod validator, Error handler
│   │   ├── routes/       # Modular Express route definitions
│   │   ├── services/     # Domain business logic & atomic transaction services
│   │   ├── tests/        # Automated domain & financial calculation test suite
│   │   ├── app.ts        # Express app assembly
│   │   ├── seed.ts       # Initial users, settings & sample dataset seeder
│   │   └── server.ts     # Server bootstrap
│   └── .env.example
├── frontend/             # Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS
│   ├── src/
│   │   ├── app/          # All 15 responsive ERP modules & pages
│   │   ├── components/   # Reusable UI design system & AppLayout
│   │   ├── context/      # AuthContext (JWT session & RBAC guards)
│   │   └── lib/          # Axios API client, formatters, CSV export
│   └── .env.example
├── docs/
│   ├── API_DOCUMENTATION.md
│   └── DEPLOYMENT_GUIDE.md
├── .gitignore
└── README.md
```

---

## Technology Stack

- **Frontend:** Next.js 14, React 18, TypeScript, Tailwind CSS, Lucide React Icons, Recharts, React Hook Form, Zod, Axios
- **Backend:** Node.js, Express.js, TypeScript, Prisma ORM, Zod, bcryptjs, JWT
- **Database:** MongoDB Atlas (`jv_agro_web_db`) with automatic local persistent ACID fallback when Atlas credentials are not yet configured
- **Deployment Targets:** Frontend on **Vercel**, Backend on **Render**, Database on **MongoDB Atlas**

---

## Implemented Modules (15 Complete Pages)

1. **Login (`/login`)** — Email/Username auth, show/hide password, remember me, forgot password recovery, JWT sessions.
2. **Executive Dashboard (`/dashboard`)** — 12+ live financial/operational KPI cards, 6 Recharts visualizations (P&L, Daily Purchases, Monthly Purchases vs Sales, Inventory by Stage, Operating Expenses, Expense Categories), and recent operational feeds. All values dynamically computed from database records.
3. **Farmer Management (`/farmers`)** — CRUD, village filter, farmer profile modal with cumulative procurement qty, total cost, paid amount, pending balance, and purchase history.
4. **Tobacco Purchases (`/purchases`)** — Live cost calculations (`Qty × Rate + Transport + Truck Rent + Other`), payment tracking, and automatic Inventory Batch creation.
5. **Inventory Management (`/inventory`)** — 9-stage warehouse batch lifecycle with flexible stage jumping/skipping, stock adjustments (preventing negative inventory), and complete audit timelines.
6. **Processing Management (`/processing`)** — All 6 stages (*Urikkaradhu, Perikkaradhu, Pudi Kattudhal, Ambram Pottu Maathudhal, Muttai Kattudhal, Muttai Maathudhal*) with configurable settings-driven rates and stage-wise expense summaries.
7. **Worker Management (`/workers`)** — Male piece-rate (per pudi) and Female daily-wage workers, configurable wage rates, daily work/attendance logging, and worker profiles.
8. **Weekly Salary Management (`/salaries`)** — Automated weekly payroll with live advance preview, `Advance Deduction = min(Gross, Available Advance)`, non-negative net salary guarantee, automatic carry-forward of remaining advance, duplicate-week prevention, and printable salary statements.
9. **Advance Management (`/advances`)** — Worker advance disbursement ledger and live outstanding balances.
10. **Karuppatti Management (`/karuppatti`)** — Palm jaggery muttai procurement (`Muttai × Rate`), supplier records, and payment tracking.
11. **Sales Management (`/sales`)** — Final tobacco sales with atomic batch stock deduction, oversell prevention, automatic `Sold` status transition, safe stock restoration on cancellation, and printable commercial invoices.
12. **Expense Management (`/expenses`)** — Direct overhead logging alongside auto-synced module expenses with double-counting safeguards.
13. **Reports & Analytics (`/reports`)** — Profit & Loss, Purchases, Sales, Inventory Valuation, Processing, Salaries & Advances, and Karuppatti reports with date presets, custom date range, CSV/Excel export, and print/PDF view.
14. **User Management (`/users`)** — Admin-only RBAC management for Admin & Staff accounts with granular per-module checkboxes.
15. **Settings (`/settings`)** — Business identity, currency, default worker wages, stage-wise processing rates, custom expense categories, and password change.

---

## Local Setup Instructions

### Prerequisites
- Node.js `v20+` (verified on `v22.14.0`)
- npm `v10+`
- MongoDB Atlas connection string (optional for immediate local testing; required for cloud production)

### 1. Backend Setup
```bash
cd D:\X-Programming\JV_Agro_Web\backend
cp .env.example .env
# Edit .env with your MongoDB Atlas DATABASE_URL and JWT_SECRET
npm install
npx prisma generate
# When connected to MongoDB Atlas, push schema indexes:
# npx prisma db push
npm run seed   # Seeds Admin, Staff, Settings, and sample business dataset
npm run dev    # Starts API server at http://localhost:5000
```

### 2. Frontend Setup
```bash
cd D:\X-Programming\JV_Agro_Web\frontend
cp .env.example .env.local
npm install --legacy-peer-deps
npm run dev    # Starts Next.js web app at http://localhost:3000
```

### Default Initial Login Credentials
| Role  | Email              | Username | Password   |
|-------|--------------------|----------|------------|
| Admin | `admin@jvagro.com` | `admin`  | `admin123` |
| Staff | `staff@jvagro.com` | `staff`  | `staff123` |

*(Change default passwords immediately in **Settings → Change Account Password** before production use.)*

---

## Automated Verification & Testing

Run the automated business logic & financial calculation verification suite:
```bash
cd D:\X-Programming\JV_Agro_Web\backend
npx tsx src/tests/businessLogic.test.ts
```

This tests:
- Purchase cost formula & automatic batch creation
- Non-linear inventory stage skipping & negative stock prevention
- Weekly salary advance deduction when advance exceeds gross wages (zero net payable + accurate carry-forward)
- Duplicate weekly salary generation blocking
- Sales oversell rejection & atomic inventory deduction + restoration on delete
- Double-counting safeguard in P&L financial reporting

