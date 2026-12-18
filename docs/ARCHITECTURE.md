# BlueMoon Apartment Management System — Kiến trúc Hệ thống (Architecture v1.0)

- **Phiên bản:** `v1.0` (Checklist mục 6.5 — Technical Architecture & Component Design)
- **Phạm vi:** Hệ thống quản lý chung cư & thu phí BlueMoon (15 bảng CSDL 3NF, 59 API mục tiêu, 27 màn hình UI)
- **Sơ đồ đi kèm:** [Component Diagram v1](./diagrams/component-diagram.md) · [Database ERD v1](./diagrams/erd.md) · [OpenAPI 3.0 Contract](./api/openapi.yaml)

---

## 1. Tổng quan hệ thống & Tech Stack

BlueMoon được thiết kế theo mô hình **Client–Server tách biệt (Decoupled SPA + RESTful API)** sử dụng 100% **JavaScript** ở cả Frontend và Backend, khóa chuẩn dữ liệu qua **OpenAPI 3.0** (`docs/api/openapi.yaml`) và **Prisma Schema 15 bảng 3NF** (`backend/prisma/schema.prisma`).

| Tầng | Công nghệ & Thư viện thực tế | Vai trò |
| :--- | :--- | :--- |
| **Frontend SPA** | React 18 (JS), Vite, Tailwind CSS v4, React Router v7, Axios (`withCredentials: true`), Recharts, MSW, Vitest + RTL | Giao diện điều hành BQT (27 màn hình), quản lý phiên đăng nhập qua `AuthContext` & `ProtectedRoute`, mock API song song khi dev/test |
| **Backend API** | Node.js, Express (CommonJS), Zod v3, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, Jest + Supertest | Cung cấp REST API chuẩn hóa `{ success, data, meta, error }`, xác thực Dual-Token, phân quyền RBAC, xử lý nghiệp vụ & phát Domain Events |
| **Data & ORM** | PostgreSQL `>= 15`, Prisma ORM (`@prisma/client`), `PrismaService` Singleton | Quản trị 15 bảng chuẩn 3NF + 15 enums, transaction nguyên tử, index truy vấn nóng |
| **DevOps & Docs** | GitHub Actions CI (`.github/workflows/ci.yml`), OpenAPI 3.0, Mermaid + PNG Diagrams | Kiểm tra lint/format/unit test/build tự động trên mỗi Pull Request |

---

## 2. Kiến trúc phân tầng (Layered MVC + Repository)

Mọi request từ Frontend SPA đi qua một chuỗi xử lý phân tầng nghiêm ngặt tại Backend:

```text
Frontend SPA (React + Axios withCredentials)
   │
   ▼ HTTPS / JSON + HttpOnly Cookies
Express Security Layer (helmet, cors, cookieParser, express.json, rateLimit)
   │
   ▼ Auth & Validation Middlewares
authenticate ─▶ verifyActiveUser (Soft-Disable & passwordChangedAt) ─▶ requireRole(...) ─▶ validateRequest(Zod)
   │
   ▼ MVC + Business Layer
Controllers (HTTP I/O + sendSuccess) ─▶ Services (Business Rules + $transaction + DomainEventBus)
   │                                              │
   │                                              ├─▶ Strategy Pattern (FeeCalculator / ReportExport)
   │                                              └─▶ Observer Pattern (DomainEventBus -> AuditLogObserver, InvoiceStatusObserver)
   ▼ Data Access Layer
Repository Interfaces (I*Repository) ─▶ Prisma*Repository ─▶ PrismaService (Singleton) ─▶ PostgreSQL (15 Tables 3NF)
```

---

## 3. 5 Design Patterns áp dụng trong mã nguồn

| Design Pattern | Thành phần trong mã nguồn | Mục đích & Lợi ích |
| :--- | :--- | :--- |
| **1. Singleton** | `PrismaService` (`backend/src/lib/prisma.js`)<br>`DomainEventBus` (`backend/src/events/DomainEventBus.js`) | Đảm bảo chỉ có 1 connection pool Prisma và 1 bus sự kiện duy nhất trong tiến trình Node.js; hỗ trợ `clearObservers()` để cô lập Unit Test |
| **2. MVC Architecture** | `routes/` → `validators/` → `controllers/` → `services/` → `repositories/` | Tách biệt rõ tầng định tuyến/HTTP, kiểm tra dữ liệu đầu vào (Zod), logic nghiệp vụ và tầng truy xuất CSDL |
| **3. Repository Pattern** | Interfaces: `IUserRepository`, `IRefreshTokenRepository`, `IAuditLogRepository`, `IApartmentRepository`, `IHouseholdRepository`<br>Implementations: `Prisma*Repository` (`backend/src/repositories/prisma/`) | Đảo ngược phụ thuộc (DI), tách SQL/Prisma khỏi Service, giúp Unit Test mock repository dễ dàng với tốc độ cao |
| **4. Strategy Pattern** | `IFeeCalculationStrategy`, `FeeCalculator`, `AreaBasedFeeStrategy`, `VoluntaryFeeStrategy` (`backend/src/patterns/strategies/fee/`) | Hoán đổi linh hoạt thuật toán tính phí theo diện tích (`BY_AREA`), cố định (`FIXED`), tự nguyện (`VOLUNTARY`), gửi xe/thu hộ v2 và xuất báo cáo |
| **5. Observer Pattern** | `DomainEventBus` + `DOMAIN_EVENTS` (`backend/src/events/eventTypes.js`) + Concrete Observers (`AuditLogObserver`, `InvoiceStatusObserver`) | Ghi vết tự động mọi thao tác nhạy cảm (`ACCOUNT_*`, `PASSWORD_CHANGED`, `RESIDENCY_CHANGED`, `FEE_PRICE_UPDATED`, `PAYMENT_*`) vào `audit_logs` mà không làm phình Service |

---

## 4. Kiến trúc Bảo mật Dual-Token, Soft-Disable & RBAC

### 4.1. Dual-Token Authentication & Token Rotation
- **Access Token (JWT, mặc định 15 phút)** và **Refresh Token (JWT, mặc định 7 ngày)** được lưu trong **HttpOnly Cookie** (`SameSite=Lax`, `Secure` ở production) thông qua `backend/src/lib/token.js`.
- **Không lưu plain Refresh Token trong CSDL:** `PrismaRefreshTokenRepository` chỉ lưu mã băm **SHA-256** (`refresh_tokens.token_hash`, `VARCHAR(64) UNIQUE`) cùng `is_revoked` và `expires_at`.
- **Rotation & Reuse Detection:** Khi gọi `POST /api/auth/refresh`, `AuthService` xác minh token chưa bị thu hồi, xoay vòng trong `prisma.$transaction` (đánh dấu token cũ `isRevoked = true` và tạo bản ghi token mới). Nếu phát hiện token đã bị thu hồi được gửi lại (dấu hiệu đánh cắp), hệ thống thu hồi toàn bộ phiên của user (`revokeAllByUserId`) và trả `401 TOKEN_REUSE_DETECTED`.
- **Rate Limiting riêng cho Auth:** `authLimiter` (áp dụng cho `/login`) và `refreshLimiter` (áp dụng cho `/refresh`) được cấu hình trực tiếp trong `backend/src/routes/auth.routes.js`.

### 4.2. Cơ chế Soft-Disable & Thu hồi phiên tức thì
- Hệ thống **không xóa cứng** tài khoản BQT (`users`). Khi `ADMIN` khóa tài khoản qua `PATCH /api/users/:id/status` (`DISABLED`), `UserService` thực thi `prisma.$transaction` để cập nhật `status = 'DISABLED'` đồng thời thu hồi toàn bộ `refresh_tokens` đang hoạt động của user đó.
- Middleware `verifyActiveUser` (trong `backend/src/middlewares/authMiddleware.js`, gắn ở mức router cho mọi endpoint bảo vệ) truy vấn trạng thái hiện tại của user:
  - Chặn ngay Access Token cũ nếu `user.status !== 'ACTIVE'` (`403 ACCOUNT_DISABLED`).
  - Chặn ngay Access Token cấp trước lần đổi mật khẩu gần nhất (`tokenIatMs < passwordChangedAtMs` → `401 TOKEN_STALE`).

### 4.3. Phân quyền RBAC & Phạm vi 11/11 API của TV1

| Nhóm API (TV1) | Endpoint | Quyền (`requireRole`) | Trạng thái v1 |
| :--- | :--- | :--- | :--- |
| **Auth (5 APIs)** | `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/change-password` | Public (`login`/`refresh`/`logout`), Authenticated (`me`/`change-password`) | Hoàn thành (PR #5) |
| **Users & Profile (5 APIs)** | `PATCH /api/users/profile`<br>`GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status` | `ADMIN \| ACCOUNTANT \| STAFF` (`profile`)<br>`ADMIN` (4 API quản trị) | Hoàn thành (PR #6) |
| **Audit Logs (1 API)** | `GET /api/audit-logs` | `ADMIN` | Hoàn thành (PR #7) |

---

## 5. Chuẩn hóa Response Envelope & Xử lý lỗi

- Mọi phản hồi HTTP đều tuân thủ format thống nhất từ `backend/src/lib/response.js` và `backend/src/lib/pagination.js`:
  - **Thành công:** `{ success: true, data, meta, error: null }` (với phân trang: `meta = { total, page, limit, totalPages }`).
  - **Lỗi:** `{ success: false, data: null, meta: null, error: { code, message, details } }`.
- `backend/src/middlewares/errorHandler.js` tự động ánh xạ:
  - `ZodError` (từ `validateRequest`) → `400 VALIDATION_ERROR`.
  - `PrismaClientKnownRequestError`: `P2002` → `409 DUPLICATE_ENTRY`, `P2025` → `404 NOT_FOUND`, `P2003` → `400 INVALID_REFERENCE`, `P2023` → `400 INVALID_ID`.
  - Route không tồn tại → `notFoundHandler` (`404 NOT_FOUND`).

---

## 6. Rà soát CSDL 15 bảng, Index & Hiệu năng truy vấn v1.0

Sau khi tích hợp các module v1.0 (Auth, Users, Audit Logs, Apartments, Households, Fee Strategies), `backend/prisma/schema.prisma` giữ nguyên baseline migration `20261215105454_init` (không drift schema):

| Bảng | Truy vấn nóng v1.0 | Index đang áp dụng trong `schema.prisma` |
| :--- | :--- | :--- |
| `users` | Đăng nhập, lọc danh sách BQT theo role/status | `username` (`UNIQUE`), `email` (`UNIQUE`), `@@index([role, status])` |
| `refresh_tokens` | Tra cứu token khi refresh, thu hồi toàn bộ phiên user | `token_hash` (`UNIQUE`), `@@index([userId, isRevoked])`, `@@index([expiresAt])` |
| `audit_logs` | `GET /api/audit-logs` lọc `actorId`, `action`, `entityType`, `createdAt` | `@@index([actorId, createdAt])`, `@@index([entityType, entityId])`, `@@index([action, createdAt])` |
| `apartments` | Lọc theo tầng & trạng thái trống/đang ở | `code` (`UNIQUE`), `@@index([floor, status])` |
| `households` | Tra cứu hộ theo căn hộ, trạng thái và chủ hộ | `household_code` (`UNIQUE`), `@@index([apartmentId, status])`, `@@index([headResidentId])` |
| `residents` | Tìm kiếm nhân khẩu theo tên, lọc theo hộ đang hoạt động | `cccd` (`UNIQUE`), `@@index([householdId, isActive])`, `@@index([fullName])` |
| `fee_types` | Lọc danh mục khoản thu đang hiệu lực (`MANDATORY`, `VOLUNTARY`...) | `code` (`UNIQUE`), `@@index([category, isActive])` |
| `invoices` & `payments` | Tra cứu công nợ theo hộ/kỳ thu, chống thu trùng idempotency | `@@unique([billingPeriodId, householdId])`, `@@index([householdId, status])`, `idempotency_key` (`UNIQUE`), `@@index([householdId, paymentDate])` |
