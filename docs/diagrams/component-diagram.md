# BlueMoon Apartment Management System — Component Diagram (Final v2.0)

- **Phiên bản:** `v2.0 Final` (Code Freeze — Checklist mục 6.5)
- **Kiến trúc:** Decoupled SPA (React 18 JS) + Layered REST API (Express CommonJS, 59 APIs + `/api/health`) + Repository/Strategy/Observer + PostgreSQL (15 bảng 3NF)
- **Triển khai Production:** Frontend trên Vercel, Backend trên Render, CSDL trên Supabase PostgreSQL, CI/CD qua GitHub Actions
- **Tài liệu liên quan:** [ARCHITECTURE.md](../ARCHITECTURE.md) · [Database ERD v2](./erd.md) · [Deployment Diagram](./deployment-diagram.md)

![BlueMoon Component Diagram v2.0 Final](./component-diagram.png)

## 1. Sơ đồ thành phần hệ thống (Mermaid)

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (frontend/src/ — 27 Màn hình)"]
        UI["Pages & Shared UI Kit\n(Auth, Users, Residency, Vehicles, Billing, Utilities, Reports)"]
        AuthCtx["AuthContext & ProtectedRoute\n(RBAC Route Guard: ADMIN / ACCOUNTANT / STAFF)"]
        ApiClient["apiClient (Axios)\nwithCredentials: true + Auto Refresh"]
        MSW["MSW Mock Handlers\n(Dev / Vitest Isolation)"]
        UI --> AuthCtx --> ApiClient
        ApiClient -. "Mock Mode" .-> MSW
    end

    subgraph SecurityLayer["Express Gateway & Security Middlewares (backend/src/middlewares/)"]
        Edge["trust proxy + Helmet + Strict CORS\n+ CookieParser + express.json(1mb) + Global/Auth Rate Limit"]
        AuthMW["authenticate -> verifyActiveUser\n(Soft-Disable & passwordChangedAt) -> requireRole(...)"]
        ValMW["validateRequest (Zod v3)\nParams / Query / Body"]
        ErrMW["notFoundHandler + errorHandler\n(413/400 JSON, Zod, Prisma P2002/P2025/P2003/P2023)"]
    end

    subgraph AppModules["Application Modules (18 Routers — 59 APIs + Health)"]
        AuthMod["TV1: Platform, Auth, Users & Audit (11 APIs)\n/api/health, /api/auth/* (5), /api/users/* (5), /api/audit-logs (1)"]
        ResidencyMod["TV2: Residency, Vehicles, Stats & Reports (28 APIs)\n/api/apartments, /api/households, /api/residents,\n/api/residents/authority-export, /api/temporary-residences,\n/api/vehicles, /api/stats/*, /api/reports/export/*"]
        BillingMod["TV3: Fees, Billing, Invoices, Payments & Utilities (20 APIs)\n/api/fee-types, /api/voluntary-campaigns,\n/api/billing-periods, /api/invoices,\n/api/payments (idempotencyKey + void), /api/utilities/*"]
    end

    subgraph PatternsAndLib["Domain Patterns & Shared Utilities"]
        EventBus["DomainEventBus (Singleton)\n+ DOMAIN_EVENTS (14 Events v1+v2)"]
        Observers["Concrete Observers\nAuditLogObserver | InvoiceStatusObserver"]
        Strategies["Strategy Pattern (2 Families, 6 Concrete)\nFeeCalculator: AreaBased, Voluntary, Parking, UtilityImport\nReportExporter: ExcelExportStrategy, CsvExportStrategy"]
        SharedLib["Shared Lib (backend/src/lib/)\ntoken.js | corsConfig.js | response.js\npagination.js | dateRange.js | multipartParser.js"]
    end

    subgraph DataLayer["Data Access & Persistence (backend/src/repositories/ & prisma/)"]
        RepoInt["15 Repository Interfaces (DI)\nIUser, IRefreshToken, IAuditLog, IApartment,\nIHousehold, IResident, ITemporaryResidence, IStats,\nIFee, IBillingPeriod, IInvoice, IPayment,\nIReport, IUtilityBill, IVehicle"]
        RepoPrisma["15 Prisma Repositories\nPrisma*Repository ($transaction)"]
        PrismaSingleton["PrismaService (Singleton)\nbackend/src/lib/prisma.js"]
        Postgres[("PostgreSQL 15+ / Supabase (3NF)\n15 Tables + 15 Enums + Tuned Indexes")]
        RepoInt --> RepoPrisma --> PrismaSingleton --> Postgres
    end

    ApiClient -- "HTTPS JSON + HttpOnly Cookies" --> Edge
    Edge --> AuthMW --> ValMW
    ValMW --> AuthMod
    ValMW --> ResidencyMod
    ValMW --> BillingMod
    AuthMod & ResidencyMod & BillingMod -. "Errors" .-> ErrMW

    AuthMod & ResidencyMod & BillingMod --> SharedLib
    AuthMod & ResidencyMod & BillingMod --> EventBus
    EventBus --> Observers
    BillingMod --> Strategies
    ResidencyMod --> Strategies

    AuthMod & ResidencyMod & BillingMod --> RepoInt
    Observers --> PrismaSingleton
```

## 2. Bảng ánh xạ thành phần & trách nhiệm

| Thành phần | Thư mục / Tệp chính | Vai trò & Pattern | Phụ trách |
| :--- | :--- | :--- | :--- |
| **Frontend SPA** | `frontend/src/pages/`, `context/`, `hooks/`, `services/` | 27 màn hình điều hành, RBAC UI, Axios Cookie client + auto-refresh | TV4, TV5 |
| **MSW & API Contract** | `docs/api/openapi.yaml`, `frontend/src/mocks/` | Hợp đồng API OpenAPI 3.0 & dữ liệu giả lập độc lập | TV6 (QA) |
| **Security & Error Layer** | `backend/src/middlewares/` (`security.js`, `authMiddleware.js`, `validateRequest.js`, `errorHandler.js`) | Helmet, strict CORS, rate limiting, Dual-Token JWT, Soft-Disable (`verifyActiveUser`), RBAC, Zod/JSON/1MB & Prisma error mapping | TV1 |
| **Auth, Users & Audit** | `backend/src/routes/{auth,user,auditLog,health}.routes.js` | 11 API nền tảng + `/api/health` (Dual-Token rotation, chống username enumeration, quản trị BQT, audit logs) | TV1 |
| **Residency, Vehicles & Reports** | `backend/src/routes/{apartment,household,resident,authorityExport,temporaryResidence,vehicle,stats,report}.routes.js` | 28 API cư dân v1, phương tiện gửi xe v2, thống kê dashboard/công nợ và xuất báo cáo Excel/CSV | TV2 |
| **Billing, Payments & Utilities** | `backend/src/routes/{feeType,voluntaryCampaign,billingPeriod,invoice,payment,utility}.routes.js` | 20 API khoản thu, quỹ tự nguyện, kỳ thu, hóa đơn, thu phí idempotent, import thu hộ Điện–Nước–Internet | TV3 |
| **Strategy Pattern** | `backend/src/patterns/strategies/fee/` & `export/` | 4 chiến lược tính phí (`AreaBased`, `Voluntary`, `Parking`, `UtilityImport`) + 2 chiến lược xuất báo cáo (`Excel`, `CSV`) | TV3, TV2 |
| **Domain Event Bus** | `backend/src/events/DomainEventBus.js`, `eventTypes.js`, `observers/{AuditLogObserver,InvoiceStatusObserver}.js` | Singleton + Observer với 14 sự kiện v1+v2 ghi vết tự động `audit_logs` & đồng bộ trạng thái hóa đơn | TV1, TV3 |
| **Repository & DB** | `backend/src/repositories/` (15 cặp), `backend/prisma/schema.prisma`, `backend/prisma/migrations/` | Repository Pattern + `PrismaService` Singleton kết nối PostgreSQL 15 bảng 3NF + composite index đã tối ưu | TV1, TV2, TV3 |
