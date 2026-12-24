# BlueMoon — Hệ thống Quản lý Chung cư & Thu phí (IT3180 - NMCNPM)

[![CI Pipeline](https://github.com/hieuct26py/IT3180-bluemoon/actions/workflows/ci.yml/badge.svg)](https://github.com/hieuct26py/IT3180-bluemoon/actions/workflows/ci.yml)

Hệ thống phần mềm web tập trung hỗ trợ **Ban quản trị (BQT) Chung cư BlueMoon** (tọa lạc tại ngã tư Văn Phú, quy mô 30 tầng) số hóa toàn bộ quy trình quản lý **Căn hộ – Hộ khẩu – Nhân khẩu – Tạm trú/Tạm vắng**, **Cấu hình khoản thu & Phát hành kỳ thu**, **Thu phí – Xuất biên lai – Hủy phiếu**, **Thống kê & Xuất báo cáo Excel/CSV**, cùng các phân hệ mở rộng v2.0 (**Phí gửi xe** và **Thu hộ Điện – Nước – Internet**).

---

## 1. Công nghệ sử dụng (Tech Stack)

| Tầng | Công nghệ |
|---|---|
| **Frontend** | React 18 (JavaScript), Vite, Tailwind CSS v4, React Router v7, Axios, Vitest + React Testing Library |
| **Backend** | Node.js, Express (JavaScript), Prisma ORM, Zod, Dual-Token JWT (Access + Refresh Token trong HttpOnly Secure Cookie, bảng RefreshToken + Soft-Disable qua middleware verifyActiveUser), Helmet, CORS, Express Rate Limit, ExcelJS, Jest + Supertest |
| **Database** | PostgreSQL (Supabase / Local PostgreSQL) — 15 bảng chuẩn hóa (v1.0 + v2.0) |
| **CI/CD & Deploy** | GitHub Actions CI, Frontend (Vercel), Backend (Render / Railway), Database (Supabase) |

---

## 2. Kiến trúc & Cấu trúc thư mục

Dự án áp dụng kiến trúc phân tầng **MVC + Repository** kết hợp **5 Design Patterns**: `Singleton` (`PrismaService`, `DomainEventBus`), `MVC Architecture`, `Repository`, `Strategy` (`AreaBasedFeeStrategy`, `IReportExportStrategy`), và `Observer` (`AuditLogObserver`, `InvoiceStatusObserver`).

```text
IT3180-bluemoon/
├── .github/workflows/ci.yml     # GitHub Actions CI (unit test, frontend test & build)
├── backend/                     # 100% Backend (Express + JavaScript + Prisma)
│   ├── prisma/
│   │   ├── schema.prisma        # 15 bảng chuẩn hóa (v1.0 + v2.0): Hệ thống & Auth, Cư dân, Tài chính, v2.0
│   │   └── seed.js              # Dữ liệu mẫu sạch (3 vai trò RBAC, căn hộ, định mức)
│   ├── src/
│   │   ├── events/              # DomainEventBus (Singleton) & Observers
│   │   ├── lib/                 # PrismaService (Singleton) & Response helpers
│   │   ├── middlewares/         # Auth Dual-Token JWT, verifyActiveUser (Soft-Disable), RBAC requireRole, ErrorHandler
│   │   ├── patterns/strategies/ # Strategy tính phí & xuất báo cáo
│   │   ├── routes/              # API Routes (/api/health, /api/auth, ...)
│   │   ├── app.js               # Express app configuration
│   │   └── server.js            # Entry point
│   └── tests/unit/              # Jest Unit Tests
├── frontend/                    # 100% Frontend (React + Vite + Tailwind)
│   └── src/
│       ├── __tests__/           # Vitest + React Testing Library
│       ├── components/          # Layout, ProtectedRoute, Shared UI Kit
│       ├── context/             # AuthContext
│       ├── pages/               # LoginPage, DashboardPage, ...
│       ├── services/            # Axios client (withCredentials)
│       └── test/                # Vitest setup
├── docs/
│   └── api/openapi.yaml         # API Contract (OpenAPI 3.0)
└── package.json                 # Root scripts (npm run dev chạy đồng thời BE + FE)
```

---

## 3. Phân quyền hệ thống (RBAC)

| Vai trò | Đối tượng | Phạm vi chính |
|---|---|---|
| `ADMIN` | Trưởng BQT / Quản trị viên | Quản lý tài khoản BQT, phân quyền, vô hiệu hóa (Soft-Disable)/mở khóa, xem Audit Log, giám sát toàn hệ thống |
| `ACCOUNTANT` | Kế toán / Thủ quỹ | Quản lý khoản thu & đơn giá (FeeType, gồm quỹ tự nguyện category = VOLUNTARY), kỳ thu, thu phí, in/hủy phiếu thu, thu hộ v2, báo cáo tài chính |
| `STAFF` | Cán bộ hành chính | Quản lý căn hộ, hộ khẩu (tách hộ, đổi chủ hộ), nhân khẩu, tạm trú/tạm vắng, phương tiện gửi xe |

- **Xác thực Dual-Token:** Access Token + Refresh Token lưu trong **HttpOnly Secure Cookie**; quản lý thu hồi qua bảng `RefreshToken` (lưu SHA-256 hash + cờ `isRevoked`).
- **Soft-Disable tài khoản:** Không xóa cứng `User`; khi `ADMIN` vô hiệu hóa tài khoản sẽ chuyển `status = DISABLED`, thu hồi toàn bộ `RefreshToken` của user đó, và chặn ngay các Access Token cũ qua middleware `verifyActiveUser` (kiểm tra `status === 'ACTIVE'` và `passwordChangedAt`).
- **Thiết kế CSDL 15 bảng chuẩn hóa (v1.0 + v2.0):**
  - *Nhóm Hệ thống & Xác thực (3):* `User`, `RefreshToken`, `AuditLog`
  - *Nhóm Cư dân v1 (5):* `Apartment`, `Household`, `Resident`, `ResidentHistory`, `TemporaryResidence`
  - *Nhóm Tài chính v1 (5):* `FeeType` (tích hợp `unitPrice`/`unit` & quỹ tự nguyện `category = VOLUNTARY`), `BillingPeriod`, `Invoice`, `InvoiceItem` (lưu snapshot `feeName`/`unitPrice`), `Payment`
  - *Nhóm Mở rộng v2 (2):* `Vehicle`, `UtilityBill`

---

## 4. Hướng dẫn cài đặt & Chạy local (Setup Guide)

### Yêu cầu môi trường
- **Node.js** `>= 20.x`
- **PostgreSQL** `>= 15.x` (local hoặc Supabase)

### Bước 1: Clone repository
```bash
git clone https://github.com/hieuct26py/IT3180-bluemoon.git
cd IT3180-bluemoon
```

### Bước 2: Cài đặt dependencies
Chạy 1 lệnh tại thư mục gốc để cài đặt đầy đủ cho root (`concurrently`), `backend/` và `frontend/`:
```bash
npm run install:all
```

### Bước 3: Cấu hình môi trường & Khởi tạo Database (PostgreSQL)
Tạo file `.env` từ mẫu cho cả Backend và Frontend:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Cập nhật DATABASE_URL, DIRECT_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET trong backend/.env
```
Khởi tạo Prisma Client, chạy migration và seed dữ liệu mẫu:
```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
npm --prefix backend run prisma:seed
```

### Bước 4: Chạy đồng thời Backend & Frontend (1 lệnh duy nhất)
Tại thư mục gốc `IT3180-bluemoon/`:
```bash
npm run dev
```
Lệnh trên sẽ khởi chạy song song:
- **Backend API:** `http://localhost:4000` (Health check: `GET /api/health`)
- **Frontend Web:** `http://localhost:5173`

*(Tùy chọn chạy riêng lẻ từng phần nếu cần: `npm run dev:be` cho Backend hoặc `npm run dev:fe` cho Frontend.)*

### Tài khoản mẫu (sau khi chạy `prisma:seed`)
| Vai trò | Username | Mật khẩu |
|---|---|---|
| `ADMIN` | `admin` | `BlueMoon@2026` |
| `ACCOUNTANT` | `accountant` | `BlueMoon@2026` |
| `STAFF` | `staff` | `BlueMoon@2026` |

---

## 5. Kiểm thử & Build (Testing & Build)

```bash
# Backend Unit Tests (Jest)
npm --prefix backend run test:unit

# Backend Integration Tests (Jest + Supertest + PostgreSQL 15 / bluemoon_test)
# Yêu cầu tạo backend/.env.test từ backend/.env.test.example trước khi chạy
npm --prefix backend run test:it

# Frontend UI Tests (Vitest + RTL)
npm --prefix frontend test

# Build Frontend (Vite)
npm run build:fe
```

---

## 6. Hướng dẫn triển khai Cloud (Deployment Guide — Supabase + Render + Vercel)

Xem chi tiết kiến trúc triển khai tại [Sơ đồ triển khai (Deployment Diagram)](docs/diagrams/deployment-diagram.md).

![BlueMoon Deployment Diagram](docs/diagrams/deployment-diagram.png)

### Bước 1: Tạo PostgreSQL trên Supabase
1. Tạo project mới trên [Supabase](https://supabase.com) (khuyến nghị region **Southeast Asia — Singapore**).
2. Lấy 2 chuỗi kết nối trong **Connect → ORMs (Prisma)**:
   - **`DATABASE_URL` (Transaction Pooler, port `6543`):** thêm `?pgbouncer=true&connection_limit=1` ở cuối URL (dùng cho runtime trên Render).
   - **`DIRECT_URL` (Direct Connection, port `5432`):** dùng cho `npx prisma migrate deploy` và `npm run prisma:seed`.
3. Chạy `npm run prisma:seed` **1 lần duy nhất** từ máy local trỏ vào Supabase `DIRECT_URL` (hoặc trên Render Shell sau khi deploy) để tránh reset dữ liệu khi redeploy:
   ```bash
   DATABASE_URL="<DIRECT_URL>" DIRECT_URL="<DIRECT_URL>" npm --prefix backend run prisma:seed
   ```

### Bước 2: Deploy Backend trên Render (`render.yaml` Blueprint)
1. Vào [Render](https://render.com) → **New → Blueprint**, chọn repo `hieuct26py/IT3180-bluemoon` (nhánh `main`). Render sẽ tự đọc file `render.yaml`:
   - **Root Directory:** `backend`
   - **Build Command:** `npm ci && npx prisma generate`
   - **Start Command:** `npx prisma migrate deploy && npm start`
   - **Health Check Path:** `/api/health`
2. Điền các biến môi trường `sync: false`:
   - `DATABASE_URL` (Supabase pooler `:6543?pgbouncer=true&connection_limit=1`)
   - `DIRECT_URL` (Supabase direct `:5432`)
   - `FRONTEND_URL` (URL Vercel production, VD: `https://bluemoon-fe.vercel.app`)
   - `CORS_ORIGINS` (danh sách domain whitelist phân tách bằng dấu phẩy, **không dùng `*`**)
   - `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` được Render tự sinh ngẫu nhiên (`generateValue: true`).
3. Xác nhận health check trả về `200 OK` kèm trạng thái DB sẵn sàng tại `https://<render-service>.onrender.com/api/health`.

### Bước 3: Deploy Frontend trên Vercel & Khóa CORS
1. Vào [Vercel](https://vercel.com) → **Add New Project**, chọn repo `hieuct26py/IT3180-bluemoon`:
   - **Root Directory:** `frontend`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:**
     - `VITE_API_BASE_URL=https://<render-service>.onrender.com/api`
     - `VITE_USE_MOCK=false`
2. Sau khi có domain Vercel chính thức, quay lại Render cập nhật `FRONTEND_URL` và `CORS_ORIGINS` chứa chính xác domain đó (và `http://localhost:5173` nếu cần test local).

### Đường dẫn Demo Live & Lưu ý vận hành
| Thành phần | Đường dẫn | Ghi chú |
|---|---|---|
| **Frontend (Vercel)** | `https://<ten-app>.vercel.app` | Cập nhật URL chính thức sau khi hoàn tất Bước 3 |
| **Backend API (Render)** | `https://<ten-api>.onrender.com/api` | Cross-site Cookie tự động bật `HttpOnly; Secure; SameSite=None` |
| **Health Check** | `https://<ten-api>.onrender.com/api/health` | Kiểm tra server + PostgreSQL (`SELECT 1`) |

> **Lưu ý Render Free-Tier (Cold Start):** Dịch vụ miễn phí tự tạm ngủ sau 15 phút không có truy cập (~30–50 giây để khởi động lại). Trước giờ bảo vệ hoặc quay video demo, hãy mở trước đường dẫn `/api/health` 1–2 phút để đánh thức server.

---

## 7. Quy ước Git & Đóng góp (Git Conventions)

Dự án áp dụng **Trunk-Based Development** với nhánh `main` được bảo vệ:
- **Không push trực tiếp lên `main`**, mọi thay đổi phải đi qua Pull Request (PR) và vượt qua GitHub Actions CI.
- **Ranh giới code:**
  - Backend devs chỉ làm việc trong `backend/src/` và `backend/tests/unit/`.
  - Frontend devs chỉ làm việc trong `frontend/src/`.
  - QA/PM quản lý `docs/api/openapi.yaml`, `frontend/src/mocks/`, `backend/tests/integration/` và `tests/`.
- **Quy tắc đặt tên nhánh:**
  - `feat/be-<tên-tính-năng>`, `feat/fe-<tên-tính-năng>`, `test/it-<tên-module>`, `fix/<mô-tả>`, `docs/<mô-tả>`
- **Conventional Commits bắt buộc:**
  - `feat(be-auth): add login and RBAC middleware`
  - `feat(fe-billing): implement payment collection page`
  - `test(it-auth): add supertest integration tests for auth`
  - `docs(readme): update deployment guide`
  - `chore(setup): initialize project structure`
