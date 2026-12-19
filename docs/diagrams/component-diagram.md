# BlueMoon Apartment Management System — Component Diagram v1

- **Phiên bản:** `v1.0` (Checklist mục 6.5)
- **Kiến trúc:** Decoupled SPA (React 18 JS) + Layered REST API (Express CommonJS) + Repository/Strategy/Observer + PostgreSQL (15 bảng 3NF)
- **Tài liệu liên quan:** [ARCHITECTURE.md](../ARCHITECTURE.md) · [Database ERD v1](./erd.md)

![BlueMoon Component Diagram v1](./component-diagram.png)

## 1. Sơ đồ thành phần hệ thống (Mermaid)

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (frontend/src/)"]
        UI["Pages & Shared Components\n(Login, Dashboard, Users, Residency, Billing)"]
        AuthCtx["AuthContext & ProtectedRoute\n(RBAC Route Guard)"]
        ApiClient["apiClient (Axios)\nwithCredentials: true"]
        MSW["MSW Mock Handlers\n(Dev / Vitest Isolation)"]
        UI --> AuthCtx --> ApiClient
        ApiClient -. "Mock Mode" .-> MSW
    end

    subgraph SecurityLayer["Express Gateway & Middlewares (backend/src/middlewares/)"]
        Edge["Helmet + CORS + CookieParser\n+ express.json + Rate Limit"]
        AuthMW["authenticate + verifyActiveUser\n+ requireRole(ADMIN/ACCOUNTANT/STAFF)"]
        ValMW["validateRequest (Zod Schemas)"]
        ErrMW["notFoundHandler + errorHandler\n(Prisma / Zod / AppError Mapping)"]
    end

    subgraph AppModules["Application Modules (Routes -> Controllers -> Services)"]
        AuthMod["Auth & Health\n/api/health, /api/auth/* (5 APIs)"]
        UserMod["Users & Audit\n/api/users/* (5 APIs), /api/audit-logs (1 API)"]
        ResidencyMod["Residency v1\n/api/apartments, /api/households,\n/api/residents, /api/temporary-residences"]
        BillingMod["Billing & Finance v1\n/api/fee-types, /api/billing-periods,\n/api/invoices, /api/payments"]
    end

    subgraph PatternsAndLib["Domain Patterns & Shared Utilities"]
        EventBus["DomainEventBus (Singleton)\n+ DOMAIN_EVENTS (10 Events)"]
        Observers["Concrete Observers\nAuditLogObserver | InvoiceStatusObserver"]
        Strategies["Strategy Pattern\nFeeCalculator (BY_AREA, VOLUNTARY, ...)\nIReportExportStrategy (Excel/CSV)"]
        SharedLib["Shared Lib\ntoken.js | response.js | pagination.js"]
    end

    subgraph DataLayer["Data Access & Persistence (backend/src/repositories/ & prisma/)"]
        RepoInt["Repository Interfaces\nIUser | IRefreshToken | IAuditLog\nIApartment | IHousehold | ..."]
        RepoPrisma["Prisma Repositories\nPrisma*Repository (DI)"]
        PrismaSingleton["PrismaService (Singleton)"]
        Postgres[("PostgreSQL 15+ (3NF)\n15 Tables + 15 Enums")]
        RepoInt --> RepoPrisma --> PrismaSingleton --> Postgres
    end

    ApiClient -- "HTTPS JSON + HttpOnly Cookies" --> Edge
    Edge --> AuthMW --> ValMW
    ValMW --> AuthMod
    ValMW --> UserMod
    ValMW --> ResidencyMod
    ValMW --> BillingMod
    AuthMod & UserMod & ResidencyMod & BillingMod -. "Errors" .-> ErrMW

    AuthMod & UserMod & ResidencyMod & BillingMod --> SharedLib
    AuthMod & UserMod & ResidencyMod & BillingMod --> EventBus
    EventBus --> Observers
    BillingMod --> Strategies

    AuthMod & UserMod & ResidencyMod & BillingMod --> RepoInt
    Observers --> PrismaSingleton
```

## 2. Bảng ánh xạ thành phần & trách nhiệm

| Thành phần | Thư mục / Tệp chính | Vai trò & Pattern | Phụ trách |
| :--- | :--- | :--- | :--- |
| **Frontend SPA** | `frontend/src/pages/`, `context/`, `services/` | Giao diện điều hành, RBAC UI, Axios Cookie client | TV4, TV5 |
| **MSW & API Contract** | `docs/api/openapi.yaml`, `frontend/src/mocks/` | Hợp đồng API OpenAPI 3.0 & dữ liệu giả lập độc lập | TV6 (QA) |
| **Security & Error Layer** | `backend/src/middlewares/` (`authMiddleware.js`, `validateRequest.js`, `errorHandler.js`) | Dual-Token JWT, Soft-Disable (`verifyActiveUser`), RBAC, Zod & Prisma error mapping | TV1 |
| **Auth, Users & Audit** | `backend/src/routes/{auth,user,auditLog}.routes.js` + services/controllers | 11 API nền tảng (Dual-Token rotation, quản trị tài khoản BQT, nhật ký kiểm toán) | TV1 |
| **Residency v1** | `backend/src/routes/{apartment,household}.routes.js` + services/controllers | Quản lý căn hộ, hộ khẩu, tách hộ, nhân khẩu, tạm trú/tạm vắng | TV2 |
| **Billing & Fee Strategy** | `backend/src/patterns/strategies/fee/` + billing services/routes | Strategy tính phí (`BY_AREA`, `VOLUNTARY`), kỳ thu, hóa đơn, phiếu thu | TV3 |
| **Domain Event Bus** | `backend/src/events/DomainEventBus.js`, `observers/AuditLogObserver.js` | Singleton + Observer ghi vết tự động vào `audit_logs` | TV1 |
| **Repository & DB** | `backend/src/repositories/`, `backend/prisma/schema.prisma` | Repository Pattern + `PrismaService` Singleton kết nối PostgreSQL 15 bảng | TV1 |
