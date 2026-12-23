# BlueMoon Apartment Management System — Kiến trúc Hệ thống (Architecture v2.0 Final)

- **Phiên bản:** `v2.0 Final` (Code Freeze — Checklist mục 6.5 & Mục 10)
- **Phạm vi:** Hệ thống quản lý chung cư & thu phí BlueMoon (15 bảng CSDL 3NF, 59 REST API + `/api/health`, 27 màn hình UI)
- **Sơ đồ & Tài liệu đi kèm:** [Component Diagram v2.0](./diagrams/component-diagram.md) · [Database ERD v2.0](./diagrams/erd.md) · [Deployment Diagram](./diagrams/deployment-diagram.md) · [5 Design Patterns](./DESIGN_PATTERNS.md) · [OpenAPI 3.0 Contract](./api/openapi.yaml)

---

## 1. Tổng quan hệ thống & Tech Stack

BlueMoon được thiết kế theo mô hình **Client–Server tách biệt (Decoupled SPA + RESTful API)** sử dụng 100% **JavaScript** ở cả Frontend và Backend, khóa chuẩn dữ liệu qua **OpenAPI 3.0** (`docs/api/openapi.yaml`) và **Prisma Schema 15 bảng 3NF** (`backend/prisma/schema.prisma`).

| Tầng | Công nghệ & Thư viện thực tế | Vai trò |
| :--- | :--- | :--- |
| **Frontend SPA** | React 18 (JS), Vite, Tailwind CSS v4, React Router v7, Axios (`withCredentials: true`), Recharts, MSW, Vitest + RTL | Giao diện điều hành BQT (27 màn hình), quản lý phiên qua `AuthContext` & `ProtectedRoute`, mock API song song khi dev/test |
| **Backend API** | Node.js, Express (CommonJS), Zod v3, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `exceljs`, Jest + Supertest | Cung cấp 59 REST API + `/api/health` chuẩn `{ success, data, meta, error }`, xác thực Dual-Token, RBAC, xử lý nghiệp vụ & phát Domain Events |
| **Data & ORM** | PostgreSQL `>= 15` (Supabase Production), Prisma ORM (`@prisma/client`), `PrismaService` Singleton | Quản trị 15 bảng chuẩn 3NF + 15 enums, `$transaction` nguyên tử, composite index truy vấn nóng |
| **DevOps & Docs** | GitHub Actions CI (`.github/workflows/ci.yml`), Vercel (FE), Render (BE), OpenAPI 3.0, Mermaid + PNG Diagrams | Kiểm tra lint/format/unit test/build tự động trên mỗi Pull Request và triển khai production |

---

## 2. Kiến trúc phân tầng (Layered MVC + Security Pipeline)

Mọi request từ Frontend SPA đi qua chuỗi xử lý phân tầng nghiêm ngặt tại `backend/src/app.js`:

```text
Frontend SPA (React 18 + Axios withCredentials: true)
   │
   ▼ HTTPS / JSON (limit: 1mb) + HttpOnly Cookies
Express Security & Edge Layer (backend/src/app.js & middlewares/security.js)
   ├─▶ app.set('trust proxy', 1) & app.disable('x-powered-by')
   ├─▶ helmet() + cors(createCorsOptions()) + cookieParser() + express.json({ limit: '1mb' })
   └─▶ Global API Rate Limiter (/api) + Auth/Refresh Rate Limiters (/api/auth/*)
   │
   ▼ Auth & Validation Middlewares
authenticate ─▶ verifyActiveUser (Soft-Disable & passwordChangedAt) ─▶ requireRoleGuard(...) ─▶ validateRequest(Zod)
   │
   ▼ MVC + Business Layer (18 Routers -> 15 Controllers -> 15 Services)
Controllers (HTTP I/O + sendSuccess) ─▶ Services (Business Rules + $transaction + DomainEventBus)
   │                                              │
   │                                              ├─▶ Strategy Pattern (FeeCalculator / ReportExporter)
   │                                              └─▶ Observer Pattern (DomainEventBus -> AuditLogObserver, InvoiceStatusObserver)
   ▼ Data Access Layer
15 Repository Interfaces (I*Repository) ─▶ 15 Prisma*Repository ─▶ PrismaService (Singleton) ─▶ PostgreSQL (15 Tables 3NF)
```

---

## 3. 5 Design Patterns & Tham chiếu mã nguồn thực tế

### 3.1. Bảng tổng hợp 5 Design Patterns

| STT | Design Pattern | Thành phần & Đường dẫn thực tế trong `backend/src/` | Mục đích & Lợi ích |
| :---: | :--- | :--- | :--- |
| **1** | **Singleton** | `PrismaService` (`backend/src/lib/prisma.js`)<br>`DomainEventBus` (`backend/src/events/DomainEventBus.js`) | Đảm bảo chỉ có 1 connection pool Prisma và 1 bus sự kiện duy nhất trong tiến trình Node.js; hỗ trợ `clearObservers()` để cô lập Unit Test |
| **2** | **MVC Architecture** | `backend/src/routes/` (18 routers) → `validators/` (16 files) → `controllers/` (15 files) → `services/` (15 files) → `repositories/` (15 cặp) | Tách biệt rõ tầng định tuyến/HTTP, kiểm tra dữ liệu đầu vào (Zod), logic nghiệp vụ và tầng truy xuất CSDL; hỗ trợ DI factory cho mọi Controller/Route |
| **3** | **Repository** | `backend/src/repositories/interfaces/I*Repository.js` (15 interfaces)<br>`backend/src/repositories/prisma/Prisma*Repository.js` (15 implementations) | Đảo ngược phụ thuộc (DI), tách truy vấn Prisma khỏi Service, giúp Jest Unit Test mock repository nhanh và không phụ thuộc DB thật |
| **4** | **Strategy** | **Tính phí (`backend/src/patterns/strategies/fee/`):** `IFeeCalculationStrategy.js`, `FeeCalculator.js`, `AreaBasedFeeStrategy.js`, `VoluntaryFeeStrategy.js`, `ParkingFeeStrategy.js`, `UtilityImportFeeStrategy.js`, `index.js`<br>**Xuất báo cáo (`backend/src/patterns/strategies/export/`):** `IReportExportStrategy.js`, `ReportExporter.js`, `ExcelExportStrategy.js`, `CsvExportStrategy.js`, `index.js` | Hoán đổi linh hoạt thuật toán tính phí (`BY_AREA`, `FIXED`, `VOLUNTARY`, `PER_VEHICLE` v2, `UTILITY_IMPORT` v2) và xuất báo cáo (`.xlsx`, `.csv`) mà không sửa code Service |
| **5** | **Observer** | Subject: `backend/src/events/DomainEventBus.js` & `backend/src/events/eventTypes.js` (14 events v1+v2)<br>Observers: `backend/src/events/observers/AuditLogObserver.js`, `backend/src/events/observers/InvoiceStatusObserver.js` | Ghi vết tự động mọi thao tác nhạy cảm vào `audit_logs` và đồng bộ trạng thái `invoices` (`UNPAID`/`PARTIAL`/`PAID`) khi thu hoặc hủy phiếu thu |

### 3.2. Danh mục 15 cặp Repository (Interfaces & Prisma Implementations)

| Nhóm | Interface (`backend/src/repositories/interfaces/`) | Prisma Implementation (`backend/src/repositories/prisma/`) |
| :--- | :--- | :--- |
| **Hệ thống & Auth (3)** | `IUserRepository.js`, `IRefreshTokenRepository.js`, `IAuditLogRepository.js` | `PrismaUserRepository.js`, `PrismaRefreshTokenRepository.js`, `PrismaAuditLogRepository.js` |
| **Cư dân & Thống kê (5)** | `IApartmentRepository.js`, `IHouseholdRepository.js`, `IResidentRepository.js`, `ITemporaryResidenceRepository.js`, `IStatsRepository.js` | `PrismaApartmentRepository.js`, `PrismaHouseholdRepository.js`, `PrismaResidentRepository.js`, `PrismaTemporaryResidenceRepository.js`, `PrismaStatsRepository.js` |
| **Tài chính & Báo cáo (5)** | `IFeeRepository.js`, `IBillingPeriodRepository.js`, `IInvoiceRepository.js`, `IPaymentRepository.js`, `IReportRepository.js` | `PrismaFeeRepository.js`, `PrismaBillingPeriodRepository.js`, `PrismaInvoiceRepository.js`, `PrismaPaymentRepository.js`, `PrismaReportRepository.js` |
| **Mở rộng v2.0 (2)** | `IUtilityBillRepository.js`, `IVehicleRepository.js` *(nhánh v2 Vehicles)* | `PrismaUtilityBillRepository.js`, `PrismaVehicleRepository.js` *(nhánh v2 Vehicles)* |

### 3.3. Danh mục 18 Routers gắn tại `backend/src/app.js`

- **TV1 — Platform, Auth, Users & Audit:** `health.routes.js`, `auth.routes.js`, `user.routes.js`, `auditLog.routes.js`
- **TV2 — Cư dân, Phương tiện v2, Thống kê & Báo cáo:** `apartment.routes.js`, `household.routes.js`, `resident.routes.js`, `authorityExport.routes.js`, `temporaryResidence.routes.js`, `vehicle.routes.js` *(v2)*, `stats.routes.js`, `report.routes.js`
- **TV3 — Tài chính, Hóa đơn, Thu phí & Thu hộ v2:** `feeType.routes.js`, `voluntaryCampaign.routes.js`, `billingPeriod.routes.js`, `invoice.routes.js`, `payment.routes.js`, `utility.routes.js`

---

## 4. Kiến trúc Bảo mật Dual-Token, Soft-Disable & RBAC (59 APIs)

### 4.1. Dual-Token Authentication, Rotation & Anti-Enumeration
- **Access Token (JWT, mặc định 15 phút)** và **Refresh Token (JWT, mặc định 7 ngày)** được phát hành qua **HttpOnly Cookie** (`SameSite=Lax`, `Secure` ở production) tại `backend/src/lib/token.js`.
- **Không lưu plain Refresh Token trong CSDL:** `PrismaRefreshTokenRepository` chỉ lưu mã băm **SHA-256** (`refresh_tokens.token_hash`, `VARCHAR(64) UNIQUE`) cùng `is_revoked` và `expires_at`.
- **Rotation & Reuse Detection (`backend/src/services/auth.service.js`):** Khi gọi `POST /api/auth/refresh`, `AuthService` xoay vòng token trong `prisma.$transaction` (`rotateToken`). Nếu phát hiện token đã bị thu hồi được gửi lại, hệ thống thu hồi toàn bộ phiên của user (`revokeAllByUserId`) và trả `401 INVALID_TOKEN`.
- **Chống Username Enumeration (`POST /api/auth/login`):** Luôn thực thi `bcrypt.compare` (sử dụng `DUMMY_HASH` khi không tìm thấy username) và trả thông báo thống nhất `401 INVALID_CREDENTIALS` (`INVALID_CREDENTIALS_MESSAGE`) cho cả 3 trường hợp: sai username, sai mật khẩu, hoặc tài khoản đang `DISABLED`.

### 4.2. Cơ chế Soft-Disable & Thu hồi phiên tức thì
- Hệ thống **không xóa cứng** tài khoản BQT (`users`). Khi `ADMIN` vô hiệu hóa qua `PATCH /api/users/:id/status` (`DISABLED`), `UserService` (`backend/src/services/user.service.js`) bọc `prisma.$transaction` cập nhật `status = 'DISABLED'` và thu hồi toàn bộ `refresh_tokens`.
- Middleware `verifyActiveUser` (`backend/src/middlewares/authMiddleware.js`, gắn router-level trên mọi router bảo vệ) truy vấn DB cho mỗi request:
  - Chặn ngay Access Token cũ nếu `!user || user.status !== 'ACTIVE'` → `401 ACCOUNT_DISABLED`.
  - Chặn ngay Access Token cấp trước lần đổi mật khẩu gần nhất (`issuedAtMs < changedAtMs`) → `401 INVALID_TOKEN`.
  - Đồng bộ lại `req.user.role` mới nhất từ DB và áp dụng `requireRoleGuard` (fail-closed nếu thiếu role).
- Kiểm tra chéo toàn bộ router tự động bằng `backend/tests/unit/middlewares/routeSecurityAudit.test.js` (chỉ cho phép 4 endpoint public allowlist: `GET /api/health`, `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`).

### 4.3. Tổng hợp ma trận 59 APIs theo phân hệ

| Phân hệ (Thành viên) | Nhóm Endpoint chính | Số API | Phân quyền RBAC |
| :--- | :--- | :---: | :--- |
| **TV1 (Platform, Auth, Users, Audit)** | `/api/auth/*` (5), `/api/users/*` (5), `/api/audit-logs` (1) *(+ `/api/health`)* | **11** | Public (`login/logout/refresh`), Authenticated (`me/change-password`), `ADMIN\|ACCOUNTANT\|STAFF` (`profile`), `ADMIN` (Users CRUD & Audit) |
| **TV2 (Cư dân, Xe v2, Stats, Reports)** | `/api/apartments`, `/api/households`, `/api/residents`, `/api/residents/authority-export`, `/api/temporary-residences`, `/api/vehicles` (v2), `/api/stats/*`, `/api/reports/export/*` | **28** | Xem/thống kê: `ADMIN\|ACCOUNTANT\|STAFF`; Ghi cư dân/xe: `ADMIN\|STAFF`; Báo cáo/stats chuyên sâu: `ADMIN\|ACCOUNTANT` |
| **TV3 (Khoản thu, Kỳ thu, Thu phí, Thu hộ v2)** | `/api/fee-types`, `/api/voluntary-campaigns`, `/api/billing-periods`, `/api/invoices`, `/api/payments`, `/api/utilities/*` (v2) | **20** | Xem: `ADMIN\|ACCOUNTANT\|STAFF`; Cấu hình phí, lập kỳ thu, thu/hủy phiếu thu & import tiện ích: `ADMIN\|ACCOUNTANT` |
| **Tổng toàn hệ thống** | **18 Routers (v1.0 + v2.0)** | **59** | Kiểm soát đồng nhất bởi `authenticate` + `verifyActiveUser` + `requireRole` |

---

## 5. Chuẩn hóa Response Envelope & Xử lý lỗi

- Mọi phản hồi HTTP đều tuân thủ format thống nhất từ `backend/src/lib/response.js` và `backend/src/lib/pagination.js`:
  - **Thành công:** `{ success: true, data, meta, error: null }` (với phân trang: `meta = { total, page, limit, totalPages }`).
  - **Lỗi:** `{ success: false, data: null, meta: null, error: { code, message, details } }`.
- `backend/src/middlewares/errorHandler.js` tự động ánh xạ:
  - `AppError` → mã HTTP & `code` nghiệp vụ tương ứng.
  - `ZodError` (từ `backend/src/middlewares/validateRequest.js`) → `400 VALIDATION_ERROR`.
  - Giới hạn body `express.json({ limit: '1mb' })`: `entity.too.large` → `413 PAYLOAD_TOO_LARGE`; JSON sai cú pháp (`entity.parse.failed` / `SyntaxError` 400) → `400 INVALID_JSON`.
  - `PrismaClientKnownRequestError`: `P2002` → `409 DUPLICATE_ENTRY`, `P2025` → `404 NOT_FOUND`, `P2003` → `400 INVALID_REFERENCE`, `P2023` → `400 INVALID_ID`.
  - Route không tồn tại → `notFoundHandler` (`404 NOT_FOUND`).

---

## 6. Rà soát CSDL 15 bảng, Migrations & Composite Indexes

`backend/prisma/schema.prisma` (15 bảng 3NF + 15 enums) được quản lý qua 3 migrations nối tiếp sạch, không drift, kèm `backend/prisma/seed.js` (Seed v2 kỳ thu `2026-10`) và `backend/prisma/resetSeed.js`:

1. `20261215105454_init` — Khởi tạo toàn bộ 15 bảng 3NF, 15 enums và 20 khóa ngoại (`Cascade` / `SetNull` / `Restrict`).
2. `20261222120000_unique_active_vehicle_license_plate` — Partial unique index `vehicles_active_license_plate_unique_idx` trên `UPPER(license_plate) WHERE is_active = true`.
3. `20261223094357_tune_composite_indexes` — Tối ưu composite index cho các truy vấn nóng trên 10 bảng (`audit_logs`, `households`, `residents`, `resident_histories`, `temporary_residences`, `billing_periods`, `invoices`, `payments`, `vehicles`, `utility_bills`).

| Bảng | Truy vấn nóng Production | Index đang áp dụng |
| :--- | :--- | :--- |
| `users`, `refresh_tokens` | Đăng nhập, lọc BQT, xoay vòng & thu hồi token | `username`/`email`/`token_hash` (`UNIQUE`), `@@index([role, status])`, `@@index([userId, isRevoked])`, `@@index([expiresAt])` |
| `audit_logs` | Lọc theo actor, action, entity & sắp xếp `createdAt DESC` | `@@index([actorId, createdAt])`, `@@index([entityType, entityId])`, `@@index([action, createdAt])`, `@@index([createdAt])` |
| `apartments`, `households` | Lọc tầng, trạng thái trống/ở, hộ khẩu hoạt động & chủ hộ | `code`/`household_code` (`UNIQUE`), `@@index([floor, status])`, `@@index([apartmentId, status])`, `@@index([headResidentId])`, `@@index([status, createdAt])` |
| `residents`, `resident_histories`, `temporary_residences` | Tìm kiếm tên, xuất biểu mẫu công an, lịch sử & hồ sơ tạm trú | `cccd` (`UNIQUE`), `@@index([householdId, isActive])`, `@@index([isActive, residencyStatus])`, `@@index([householdId, changeDate])`, `@@index([status, endDate])` |
| `fee_types`, `billing_periods` | Lọc khoản thu theo `category`, kỳ thu mở theo `dueDate` | `code` (`UNIQUE`), `@@unique([year, month])`, `@@index([category, isActive])`, `@@index([status, dueDate])` |
| `invoices`, `payments` | Công nợ quá hạn, chống thu trùng `idempotencyKey`, báo cáo quỹ/tháng | `@@unique([billingPeriodId, householdId])`, `@@index([status, dueDate])`, `idempotency_key` (`UNIQUE`), `@@index([feeTypeId, status, paymentDate])`, `@@index([status, paymentDate])` |
| `vehicles`, `utility_bills` | Đếm xe theo hộ/loại, chống trùng biển số đang gửi, lọc thu hộ theo kỳ & trạng thái | `@@index([householdId, isActive])`, `@@index([isActive, vehicleType])`, Partial Unique `UPPER(license_plate)`, `@@unique([billingPeriodId, apartmentId, utilityType])`, `@@index([billingPeriodId, status])` |
