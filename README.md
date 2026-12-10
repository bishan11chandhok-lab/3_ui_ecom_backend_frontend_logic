# STOKES EUROCAT — International B2B Automotive Spare Parts Catalogue & Inquiry Platform

**STOKES EUROCAT** is the international B2B automotive aftermarket spare parts catalogue, inquiry management, CRM, and private quotation platform for **STOKES GERMANY**, built with **Next.js 16 (App Router, `basePath: "/eurocat"`)**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Express 5**, **PostgreSQL**, and **Prisma ORM 7**.

---

## 1. Architecture & Applications

| Application | Directory | Default URL | Port |
| --- | --- | --- | --- |
| **Backend REST API** | `C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\backend` | `http://localhost:4000/api/v1` | `4000` |
| **Customer Storefront (Next.js)** | `C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat` | `http://localhost:3000/eurocat` | `3000` |
| **Admin CRM & Catalogue Panel** | `C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\admin` | `http://localhost:3001/admin` | `3001` |

---

## 2. How to Run This Project

### Prerequisites
- **Node.js** (v20+) and **npm**
- **PostgreSQL** running locally on port `5432` with databases `stokes_eurocat_dev` and `stokes_eurocat_shadow` owned by `stokes_dev`.

### Step 1: Install Dependencies (All 3 Apps)
```powershell
# 1. Storefront Frontend (from project root)
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat
npm install

# 2. Backend API
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\backend
npm install

# 3. Admin Panel
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\admin
npm install
```

### Step 2: Configure Environment Files (Private — Never Commit)
- **Root Storefront**: `.env.example` → `.env.local`
- **Backend API**: `backend/.env.example` → `backend/.env` (fill in `DATABASE_URL`, `SHADOW_DATABASE_URL`, `SESSION_SECRET`, plus optional `SMTP_*`, `CLOUDINARY_*`, and `GOOGLE_*`).
- **Admin Panel**: `admin/.env.example` → `admin/.env.local` (`NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1`, `NEXT_PUBLIC_STOREFRONT_URL=http://localhost:3000/eurocat`).

### Step 3: Apply Migrations, Generate Prisma Client & Seed Database
Run from `C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\backend`:
```powershell
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\backend
npx prisma migrate deploy
npx prisma generate
npm run prisma:seed
```

### Step 4: Run All 3 Servers (3 Separate Terminals)

**Terminal 1 — Backend API (`http://localhost:4000`):**
```powershell
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\backend
npm run dev
```

**Terminal 2 — Customer Storefront (`http://localhost:3000/eurocat`):**
```powershell
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat
npm run dev
```

**Terminal 3 — Admin Panel (`http://localhost:3001/admin`):**
```powershell
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\admin
npm run dev
```

> **Note:** On Windows, stop any running `next dev` process holding `.next` before running `npm run build` in the root storefront.

---

## 3. Verification, Testing & Production Build Commands

```powershell
# Backend (run from ...\stokes-eurocat\backend)
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\backend
npm run typecheck
npm test
npm run build

# Admin Panel (run from ...\stokes-eurocat\admin)
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat\admin
npm run typecheck
npm run lint
npm run build

# Storefront Frontend (run from ...\stokes-eurocat)
cd C:\Users\HP\Documents\web_building\2_ecom_layout\stokes-eurocat
npx tsc --noEmit
npm test
npm run lint
npm run build
```

---

## 4. Complete Project File Structure

```text
stokes-eurocat/
├── README.md                                # Project guide, setup commands & file map
├── package.json                             # Storefront scripts & dependencies (Next 16, React 19)
├── next.config.ts                           # basePath: "/eurocat", security headers, Turbopack root
├── eslint.config.mjs                        # Storefront ESLint config
├── tsconfig.json                            # Storefront TypeScript config
├── vitest.config.ts                         # Storefront Vitest config
├── .env.example                             # Storefront environment template
├── public/                                  # Static icons, brand/product images & hero video
├── tests/eurocat.test.ts                    # Storefront unit tests (Vitest)
├── src/
│   ├── proxy.ts                             # Next.js 16 proxy: 5-language prefix routing (/en,/de,/fr,/ar,/ru) & noindex headers
│   ├── app/                                 # Next.js App Router pages (/eurocat/*)
│   │   ├── layout.tsx                       # Dynamic <html lang dir="rtl|ltr">, Organization/WebSite JSON-LD, CookieConsentBanner
│   │   ├── page.tsx                         # Storefront homepage
│   │   ├── products/                        # Spare parts catalog & dynamic product detail ([slug]) with Product JSON-LD
│   │   ├── category/[slug]/                 # Category SEO pages with BreadcrumbList & ItemList JSON-LD
│   │   ├── manufacturer/[slug]/             # Vehicle manufacturer SEO pages (Audi, BMW, Mercedes-Benz, etc.)
│   │   ├── vehicle-finder/                  # Vehicle compatibility finder
│   │   ├── dealers/                         # Authorized B2B distributors & dealers
│   │   ├── inquiry-list/                    # B2B Inquiry List & Request a Quote submission
│   │   ├── track-inquiry/                   # Secure guest/customer inquiry tracking
│   │   ├── notifications/                   # Product release subscription page
│   │   ├── account/                         # Authenticated customer portal (profile, inquiries, quotations, garage)
│   │   ├── login/, register/, forgot-password/, reset-password/, verify-email/
│   │   ├── privacy-policy/, cookie-policy/, terms/  # GDPR legal & compliance pages
│   │   ├── sitemap.ts                       # Dynamic 5-language XML sitemap (hreflang alternates)
│   │   ├── robots.ts                        # Crawl rules & private route exclusions
│   │   └── not-found.tsx                    # Custom 404 page
│   ├── components/
│   │   ├── home/                            # OemSearchStrip, RecentlyViewedSection, FaqAccordion
│   │   ├── layout/                          # Header (language switcher, country flags, inquiry badge), Footer
│   │   ├── legal/                           # CookieConsentBanner (consent-gated GA4)
│   │   ├── products/                        # ProductCard, ProductCatalog, ProductListingClient, ProductDetailClient
│   │   ├── ui/                              # CatalogImageBox, CountryFlag, CountrySelector
│   │   └── vehicle/                         # VehicleFinderBox, VehicleModal
│   ├── config/site.ts                       # SITE_CONFIG, basePath, apiBaseUrl, 5 supported locales
│   ├── context/EurocatContext.tsx           # Global state (inquiry list, wishlist, vehicle, locale, auth)
│   ├── i18n/
│   │   ├── messages.ts                      # UI translations (EN, DE, FR, AR, RU)
│   │   └── seoKeywords.ts                   # Localized B2B SEO titles, descriptions & keywords
│   ├── lib/
│   │   ├── seo.ts                           # Hreflang, canonical URLs, RTL detection & request locale context
│   │   └── analytics.ts                     # Consent-gated GA4 tracking (zero PII/tokens)
│   ├── services/                            # apiClient, authService, categoryService, productService, inquiryService, vehicleService
│   └── types/index.ts                       # Shared frontend TypeScript interfaces
│
├── admin/                                   # Separate Next.js 16 Admin Panel (Port 3001)
│   ├── package.json
│   ├── next.config.ts
│   └── src/
│       ├── app/
│       │   ├── page.tsx                     # Live PostgreSQL CRM & inquiry KPI dashboard
│       │   ├── inquiries/page.tsx           # Inquiry management, status workflow, notes & Excel export
│       │   ├── customers/page.tsx           # Customer CRM profiles & repeat customer tracking
│       │   ├── quotations/page.tsx          # Private B2B quotation builder & PDF download
│       │   ├── sales-team/page.tsx          # Sales representative assignment & load tracking
│       │   ├── distributors/page.tsx        # Regional authorized distributor management
│       │   ├── follow-ups/page.tsx          # Pending & overdue sales follow-ups
│       │   ├── notifications/page.tsx       # Product launch subscriber campaigns
│       │   ├── products/ & categories/      # Catalogue management
│       │   ├── media/page.tsx               # Cloudinary & local fallback media library
│       │   ├── seo/page.tsx                 # SEO Audit (missing/duplicate meta, 5-lang coverage, canonicals, 301 redirects)
│       │   ├── reports/ & settings/ & users/
│       └── components/                      # AdminShell, ProductFormModal
│
└── backend/                                 # Express 5 + TypeScript + Prisma 7 API (Port 4000)
    ├── package.json
    ├── prisma.config.ts
    ├── prisma/
    │   ├── schema.prisma                    # Normalized PostgreSQL schema (products, inquiries, CRM, quotations, SEO)
    │   ├── seed.ts                          # Idempotent catalog, vehicle & admin seed
    │   └── migrations/                      # Non-destructive Prisma migrations
    ├── storage/                             # Local media fallback & private quotation PDFs
    ├── tests/                               # Vitest + Supertest integration suites (28 tests across 5 files)
    └── src/
        ├── app.ts & server.ts               # Helmet, CORS, rate limit, cookieParser, Pino logs, /api/v1 routers
        ├── config/                          # env.ts (Zod), database.ts (pg + PrismaPg adapter)
        ├── controllers/                     # catalog, auth, account, admin, inquiry, crm
        ├── middleware/                      # authMiddleware (RBAC), errorHandler, validateRequest
        ├── repositories/                    # catalogRepository (no public pricing exposed)
        ├── routes/                          # catalogRoutes, authRoutes, accountRoutes, adminRoutes, inquiryRoutes, crmRoutes
        ├── services/                        # inquiryService, crmService, pdfService, otpService, cloudinaryService, storageService
        └── validators/                      # Zod request schemas
```

---

## 5. Key Features Implemented
- **B2B Inquiry & Quotation Workflow**: Public pricing, cart, and checkout removed; replaced with **Add to Inquiry**, **Inquiry List** (guest localStorage + authenticated PostgreSQL sync), **Request a Quote**, unique `INQ-...` reference numbers, private **PDF Quotations**, and secure token-based inquiry tracking.
- **Multilingual International SEO (EN, DE, FR, AR, RU)**: Crawlable language prefixes (`/eurocat/en/...`, `/eurocat/de/...`, `/eurocat/fr/...`, `/eurocat/ar/...`, `/eurocat/ru/...` ready for `/<lang>/eurocat/`), automatic `<html lang>` + `dir="rtl"` for Arabic, reciprocal `hreflang` + `x-default`, self-referencing canonicals, dynamic multi-language `sitemap.xml`, `robots.txt`, and structured JSON-LD (`Organization`, `WebSite`, `ContactPoint`, `Product`, `BreadcrumbList`, `ItemList`).
- **Admin CRM & SEO Audit**: Real-time PostgreSQL inquiry KPIs, customer classification, distributor routing, sales follow-ups, Excel export, and SEO audit dashboard checking missing meta tags, duplicate titles, 5-language translation coverage, canonicals, and 301 redirects.
- **Security & GDPR Compliance**: HTTP-only session cookies, CSRF double-submit protection, Helmet, CORS, rate limiting, `Referrer-Policy: no-referrer` on tracking & quotation PDFs, consent-gated GA4 analytics (no PII/tokens), `/privacy-policy`, `/cookie-policy`, `/terms`, and GDPR deletion request endpoint (`POST /api/v1/account/gdpr/delete-request`).
