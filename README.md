# BlueMoon — Hệ thống Quản lý Chung cư & Thu phí (IT3180 - NMCNPM)

[![CI Pipeline](https://github.com/hieuct26py/IT3180-bluemoon/actions/workflows/ci.yml/badge.svg)](https://github.com/hieuct26py/IT3180-bluemoon/actions/workflows/ci.yml)

Hệ thống phần mềm web tập trung hỗ trợ **Ban quản trị (BQT) Chung cư BlueMoon** (tọa lạc tại ngã tư Văn Phú, quy mô 30 tầng) số hóa toàn bộ quy trình quản lý **Căn hộ – Hộ khẩu – Nhân khẩu – Tạm trú/Tạm vắng**, **Cấu hình khoản thu & Phát hành kỳ thu**, **Thu phí – Xuất biên lai – Hủy phiếu**, **Thống kê & Xuất báo cáo Excel/CSV**, cùng các phân hệ mở rộng v2.0 (**Phí gửi xe** và **Thu hộ Điện – Nước – Internet**).

---

## 1. Công nghệ sử dụng (Tech Stack)

| Tầng | Công nghệ |
|---|---|
| **Frontend** | React 18 (JavaScript), Vite, Tailwind CSS v4, React Router v7, Axios, Vitest + React Testing Library |
| **Backend** | Node.js, Express (JavaScript), Prisma ORM, Zod, JWT (HttpOnly Cookie), Helmet, CORS, Express Rate Limit, ExcelJS, Jest + Supertest |
| **Database** | PostgreSQL (Supabase / Local PostgreSQL) — 16 bảng chuẩn hóa (v1.0 + v2.0) |
| **CI/CD & Deploy** | GitHub Actions CI, Frontend (Vercel), Backend (Render / Railway), Database (Supabase) |

---

## 2. Kiến trúc & Cấu trúc thư mục

Dự án áp dụng kiến trúc phân tầng **MVC + Repository** kết hợp **5 Design Patterns**: `Singleton` (`PrismaService`, `DomainEventBus`), `MVC Architecture`, `Repository`, `Strategy` (`AreaBasedFeeStrategy`, `IReportExportStrategy`), và `Observer` (`AuditLogObserver`, `InvoiceStatusObserver`, `NotificationObserver`).

```text
IT3180-bluemoon/
├── .github/workflows/ci.yml     # GitHub Actions CI (unit test, frontend test & build)
├── backend/                     # 100% Backend (Express + JavaScript + Prisma)
│   ├── prisma/
│   │   ├── schema.prisma        # 16 bảng PostgreSQL (System, Cư dân, Tài chính, v2.0)
│   │   └── seed.js              # Dữ liệu mẫu sạch (3 vai trò RBAC, căn hộ, định mức)
│   ├── src/
│   │   ├── events/              # DomainEventBus (Singleton) & Observers
│   │   ├── lib/                 # PrismaService (Singleton) & Response helpers
│   │   ├── middlewares/         # Auth JWT, RBAC requireRole, Global ErrorHandler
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
└── docs/
    └── api/openapi.yaml         # API Contract (OpenAPI 3.0)
```

---

## 3. Phân quyền hệ thống (RBAC)

| Vai trò | Đối tượng | Phạm vi chính |
|---|---|---|
| `ADMIN` | Trưởng BQT / Quản trị viên | Quản lý tài khoản BQT, phân quyền, khóa/mở khóa, xem Audit Log, giám sát toàn hệ thống |
| `ACCOUNTANT` | Kế toán / Thủ quỹ | Quản lý khoản thu, đơn giá, kỳ thu, quỹ tự nguyện, thu phí, in/hủy phiếu thu, thu hộ v2, báo cáo tài chính |
| `STAFF` | Cán bộ hành chính | Quản lý căn hộ, hộ khẩu (tách hộ, đổi chủ hộ), nhân khẩu, tạm trú/tạm vắng, phương tiện gửi xe |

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

### Bước 2: Cấu hình & Chạy Backend
```bash
cd backend
cp .env.example .env
# Cập nhật DATABASE_URL, DIRECT_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET trong .env

npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```
Backend mặc định chạy tại `http://localhost:4000` (Health check: `GET /api/health`).

### Bước 3: Cấu hình & Chạy Frontend
Mở terminal mới tại thư mục gốc:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend mặc định chạy tại `http://localhost:5173`.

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

# Frontend UI Tests (Vitest + RTL)
npm --prefix frontend test

# Build Frontend (Vite)
npm run build:fe
```

---

## 6. Quy ước Git & Đóng góp (Git Conventions)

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
