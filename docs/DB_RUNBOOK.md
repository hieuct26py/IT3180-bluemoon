# BlueMoon — Production DB Verification Runbook & Demo Accounts (Checklist 11)

Tài liệu vận hành và nghiệm thu cơ sở dữ liệu **PostgreSQL (Supabase / Local)** cho hệ thống **Quản lý Chung cư & Thu phí BlueMoon** (Checklist mục 11 — phần **Database + Tài khoản mẫu RBAC**).

---

## 1. Mục tiêu & Phạm vi

- Xác minh đủ **15 bảng chuẩn 3NF (v1.0 + v2.0)**, **15 enums**, **3 Prisma migrations** và các ràng buộc/index trên môi trường **Supabase Production** và **Local PostgreSQL**.
- Chuẩn hóa quy trình **reset & seed dữ liệu mẫu sạch (`prisma:reset-seed`)** trước buổi bảo vệ đồ án và quay video demo (7–10 phút), đảm bảo dữ liệu nhất quán, không chứa thông tin cá nhân thật (PII).
- Cung cấp **3 tài khoản demo RBAC** (`admin`, `accountant`, `staff`) kèm kịch bản **smoke test** đăng nhập/phân quyền.

---

## 2. Cấu hình kết nối Supabase & Biến môi trường

Trên môi trường production (**Render + Supabase**), hệ thống tách bạch 2 chuỗi kết nối trong `backend/.env` / Render Environment Variables:

| Biến môi trường | Cổng & Vai trò | Ghi chú bắt buộc |
|---|---|---|
| `DATABASE_URL` | **Supabase Transaction Pooler (`6543`)** | Dùng cho truy vấn runtime của Express + Prisma (`?pgbouncer=true&connection_limit=1`). |
| `DIRECT_URL` | **Supabase Direct Connection (`5432`)** | **Bắt buộc** cho `npx prisma migrate deploy`, `npm run prisma:seed`, `npm run prisma:reset-seed` để tránh lỗi prepared statements qua PgBouncer. |
| `ALLOW_PRODUCTION_RESET` | Cờ bảo vệ khi reset DB | Cơ chế an toàn trong `backend/prisma/resetSeed.js`: khi `NODE_ENV=production`, script sẽ **từ chối chạy** nếu thiếu `ALLOW_PRODUCTION_RESET=true`. |
| `RATE_LIMIT_MAX` | Giới hạn Global API (`5000`) | Nới giới hạn request / 15 phút (mặc định `300`) khi demo trên lớp, chạy E2E hoặc nhiều máy dùng chung Wi-Fi NAT để tránh lỗi `HTTP 429`. |

Ví dụ cấu hình chuẩn (tham chiếu `backend/.env.example`):

```env
DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres:<PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres"
```

> [!IMPORTANT]
> Không đặt `prisma:seed` hay `prisma:reset-seed` vào `startCommand` của `render.yaml` (`startCommand` chỉ chạy `npx prisma migrate deploy && npm start`) để tránh ghi đè hoặc xóa nhầm dữ liệu mỗi lần Render redeploy.

---

## 3. Quy trình kiểm tra 15 bảng, 15 enums & 3 Prisma Migrations

### 3.1. Kiểm tra bằng Prisma CLI (chạy trong `backend/`)

```powershell
# PowerShell (Windows)
Push-Location backend
npx.cmd prisma validate
npx.cmd prisma migrate deploy
npx.cmd prisma migrate status
Pop-Location
```

```bash
# Bash / Render Shell
cd backend
npx prisma validate
npx prisma migrate deploy
npx prisma migrate status
```

Trạng thái hợp lệ phải hiển thị `Database schema is up to date!` với đầy đủ **3 migrations** ở trạng thái `Applied`:

1. `20261215105454_init` — Khởi tạo 15 bảng + 15 enums + khóa ngoại 3NF.
2. `20261222120000_unique_active_vehicle_license_plate` — Partial unique index `vehicles_active_license_plate_unique_idx` chống trùng biển số xe đang gửi (`is_active = true`).
3. `20261223094357_tune_composite_indexes` — Tối ưu composite indexes trên 10 bảng nghiệp vụ.

### 3.2. Kiểm tra trực tiếp trên Supabase SQL Editor

Chạy các truy vấn sau trong **Supabase Dashboard → SQL Editor**:

**1) Xác nhận đủ 15 bảng thuộc 4 nhóm:**

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
  AND table_name <> '_prisma_migrations'
ORDER BY table_name;
```

Danh sách 15 bảng kỳ vọng:
- *Nhóm Hệ thống & Xác thực (3):* `users`, `refresh_tokens`, `audit_logs`
- *Nhóm Cư dân v1 (5):* `apartments`, `households`, `residents`, `resident_histories`, `temporary_residences`
- *Nhóm Tài chính v1 (5):* `fee_types`, `billing_periods`, `invoices`, `invoice_items`, `payments`
- *Nhóm Mở rộng v2 (2):* `vehicles`, `utility_bills`

**2) Xác nhận đủ 15 enums và các index trọng yếu:**

```sql
-- Kiểm tra 15 enum types
SELECT typname
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public' AND t.typtype = 'e'
ORDER BY typname;

-- Kiểm tra partial unique index biển số xe và composite indexes
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('vehicles', 'invoices', 'payments', 'utility_bills', 'audit_logs')
ORDER BY tablename, indexname;
```

**3) Đếm nhanh số bản ghi sau khi seed sạch:**

```sql
SELECT 'users' AS tbl, COUNT(*) FROM users
UNION ALL SELECT 'apartments', COUNT(*) FROM apartments
UNION ALL SELECT 'households', COUNT(*) FROM households
UNION ALL SELECT 'residents', COUNT(*) FROM residents
UNION ALL SELECT 'fee_types', COUNT(*) FROM fee_types
UNION ALL SELECT 'vehicles', COUNT(*) FROM vehicles
UNION ALL SELECT 'billing_periods', COUNT(*) FROM billing_periods
UNION ALL SELECT 'utility_bills', COUNT(*) FROM utility_bills
UNION ALL SELECT 'invoices', COUNT(*) FROM invoices
UNION ALL SELECT 'invoice_items', COUNT(*) FROM invoice_items
UNION ALL SELECT 'payments', COUNT(*) FROM payments
UNION ALL SELECT 'audit_logs', COUNT(*) FROM audit_logs
UNION ALL SELECT 'refresh_tokens', COUNT(*) FROM refresh_tokens
ORDER BY tbl;
```

### 3.3. Đánh thức & kiểm tra Health Check Backend (Render)

Render Free-Tier tự ngủ sau 15 phút không có request (cold start ~30–50 giây). Trước khi demo hoặc quay video, kiểm tra endpoint `/api/health`:

```bash
curl -i https://<render-service>.onrender.com/api/health
```

Kết quả mong đợi: HTTP `200 OK` xác nhận Express server đang chạy và kết nối PostgreSQL qua `DATABASE_URL` thông suốt.

---

## 4. Quy trình Reset & Seed Demo Sạch (`prisma:reset-seed`)

Script `backend/prisma/resetSeed.js` thực hiện xóa dữ liệu toàn bộ 15 bảng trong **1 transaction duy nhất (`prisma.$transaction`)** theo đúng thứ tự khóa ngoại `Restrict`:
1. Xóa các bảng con: `payments`, `invoice_items`, `invoices`, `utility_bills`, `billing_periods`, `fee_types`, `vehicles`, `temporary_residences`, `resident_histories`.
2. Gỡ vòng tham chiếu chéo `Household.headResidentId <-> Resident.householdId` bằng `household.updateMany({ data: { headResidentId: null } })`.
3. Xóa các bảng gốc: `residents`, `households`, `apartments`, `audit_logs`, `refresh_tokens`, `users`.
4. Gọi `seedDatabase()` từ `backend/prisma/seed.js` để nạp lại bộ dữ liệu mẫu v2.0 sạch.

### 4.1. Chạy trên môi trường Local Dev

```powershell
# PowerShell (tại thư mục gốc repo)
npm.cmd --prefix backend run prisma:reset-seed
```

### 4.2. Chạy trên Supabase Production trước buổi bảo vệ / quay video

Đảm bảo `DIRECT_URL` trỏ đúng tới cổng `5432` của Supabase và bật cờ `ALLOW_PRODUCTION_RESET=true`:

```bash
# Bash / Render Shell
NODE_ENV=production ALLOW_PRODUCTION_RESET=true npm --prefix backend run prisma:reset-seed
```

```powershell
# PowerShell (Windows, khi trỏ backend/.env tới Supabase DIRECT_URL)
$env:NODE_ENV = "production"
$env:ALLOW_PRODUCTION_RESET = "true"
npm.cmd --prefix backend run prisma:reset-seed
Remove-Item Env:NODE_ENV, Env:ALLOW_PRODUCTION_RESET -ErrorAction SilentlyContinue
```

### 4.3. Kiểm chứng tính Idempotent của `seed.js`

Chạy lại `prisma:seed` lần thứ 2 ngay sau `prisma:reset-seed` để đảm bảo không phát sinh lỗi trùng khóa (`P2002`):

```powershell
npm.cmd --prefix backend run prisma:seed
```

### 4.4. Bộ dữ liệu mẫu chuẩn v2.0 sau khi seed sạch

| Bảng | Số lượng | Chi tiết dữ liệu mẫu (không chứa PII thật) |
|---|---:|---|
| `users` | 3 | `admin` (`ADMIN`), `accountant` (`ACCOUNTANT`), `staff` (`STAFF`) |
| `apartments` | 4 | `K101` (KIOSK, 120m², OCCUPIED), `601` (RESIDENTIAL, 75.5m², OCCUPIED), `602` (RESIDENTIAL, 75.5m², VACANT), `P3001` (PENTHOUSE, 185m², OCCUPIED) |
| `households` | 3 | `HK-K101` (Trần Thị Bình), `HK-601` (Nguyễn Văn An), `HK-P3001` (Phạm Minh Cường) |
| `residents` | 4 | Nguyễn Văn An (Chủ hộ `HK-601`), Lê Thị Dung (Vợ, `HK-601`), Trần Thị Bình (Chủ hộ `HK-K101`), Phạm Minh Cường (Chủ hộ `HK-P3001`) |
| `fee_types` | 8 | 5 khoản v1.0 (`SERVICE_FEE` 5.000đ/m², `MANAGEMENT_FEE` 7.000đ/m², `PARKING_MOTORBIKE` 70.000đ, `PARKING_CAR` 1.200.000đ, `VOLUNTARY_POOR_FUND`) + 3 khoản v2.0 (`UTILITY_ELECTRICITY`, `UTILITY_WATER`, `UTILITY_INTERNET`) |
| `vehicles` | 5 | 4 xe đang hoạt động (`29B1-601.01`, `29B1-601.02`, `30K-101.68`, `30A-300.01`) + 1 xe đã ngừng gửi (`29H1-300.99`, `isActive=false`) |
| `billing_periods` | 1 | `2026-10` (*Kỳ thu tháng 10/2026*, trạng thái `OPEN`, hạn `2026-10-25`) |
| `utility_bills` | 9 | Điện, Nước, Internet cho 3 căn hộ ở cả 3 trạng thái: `PAID` (`601`), `BILLED` (`K101`), `IMPORTED` (`P3001`) |
| `invoices` / `invoice_items` | 3 / 15 | `INV-2026-10-HK-601` (`PAID`, 1.966.000đ), `INV-2026-10-HK-K101` (`PARTIAL`, đã thu 2.000.000đ), `INV-2026-10-HK-P3001` (`UNPAID`) |
| `payments` | 3 | `PT-2026-10-001` (1.966.000đ, `BANK_TRANSFER`), `PT-2026-10-002` (2.000.000đ, `CASH`), `PT-2026-10-VOL-001` (500.000đ, `BANK_TRANSFER` — Quỹ vì người nghèo) |

---

## 5. Danh sách 3 Tài khoản Demo RBAC & Smoke Test

Cả 3 tài khoản dùng chung mật khẩu mặc định **`BlueMoon@2026`** (hash bcrypt cost `10`, trạng thái `ACTIVE`):

| Username | Email | Mật khẩu | Vai trò (`role`) | Họ tên hiển thị | SĐT | Phạm vi kiểm thử chính |
|---|---|---|---|---|---|---|
| `admin` | `admin@bluemoon.local` | `BlueMoon@2026` | `ADMIN` | Trưởng Ban Quản Trị | `0900000001` | Quản lý tài khoản BQT (`/api/users`), xem Audit Log (`/api/audit-logs`), giám sát toàn hệ thống |
| `accountant` | `accountant@bluemoon.local` | `BlueMoon@2026` | `ACCOUNTANT` | Kế Toán BQT | `0900000002` | Khoản thu, kỳ thu, thu phí/biên lai/hủy phiếu, thu hộ v2, báo cáo tài chính (bị chặn `403` ở `/api/users`, `/api/audit-logs`) |
| `staff` | `staff@bluemoon.local` | `BlueMoon@2026` | `STAFF` | Cán Bộ Hành Chính | `0900000003` | Căn hộ, hộ khẩu, nhân khẩu, tạm trú/tạm vắng, phương tiện gửi xe (bị chặn `403` ở `/api/payments`, `/api/users`, `/api/audit-logs`) |

### Kịch bản Smoke Test đăng nhập & phân quyền (API)

```bash
API_URL="https://<render-service>.onrender.com/api" # hoặc http://localhost:4000/api

# 1. Đăng nhập tài khoản admin và lưu HttpOnly cookies
curl -i -c cookies.txt -X POST "$API_URL/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"BlueMoon@2026"}'

# 2. Kiểm tra thông tin phiên hiện tại
curl -i -b cookies.txt "$API_URL/auth/me"

# 3. Kiểm tra quyền ADMIN truy cập Audit Logs -> 200 OK
curl -i -b cookies.txt "$API_URL/audit-logs"

# 4. Đăng xuất và thu hồi RefreshToken
curl -i -b cookies.txt -c cookies.txt -X POST "$API_URL/auth/logout"
```

Lặp lại bước 1–2 với `accountant` và `staff`, xác nhận `staff` gọi `GET /api/audit-logs` hoặc `POST /api/payments` trả `403 FORBIDDEN`.

---

## 6. Xử lý sự cố thường gặp (Troubleshooting)

1. **`prisma migrate deploy` bị treo hoặc báo lỗi prepared statement:** Kiểm tra `DIRECT_URL` phải dùng cổng `5432` (Direct Connection), không dùng cổng Transaction Pooler `6543`.
2. **`prisma:reset-seed` báo lỗi từ chối reset trên production:** Bổ sung `ALLOW_PRODUCTION_RESET=true` cùng `NODE_ENV=production` trước lệnh chạy; nhớ bỏ cờ này sau khi hoàn tất.
3. **Đăng nhập trả `200 OK` nhưng `GET /api/auth/me` trả `401` trên Vercel + Render:** Kiểm tra `NODE_ENV=production` trên Render (`Secure` + `SameSite=None`), `CORS_ORIGINS` phải chứa đúng domain Vercel (tuyệt đối không dùng `*` khi `credentials: true`), và Frontend đặt đúng `VITE_API_BASE_URL` (kèm `VITE_USE_MOCK=false`).
4. **Request đầu tiên mất 30–50 giây:** Bình thường do Render Free-Tier cold start; gọi trước `/api/health` để làm nóng server và kết nối pool trước khi demo.
5. **Gặp `HTTP 429 Too Many Requests` khi demo hoặc chạy E2E:** Đặt `RATE_LIMIT_MAX=5000` trong `backend/.env` (local) hoặc biến môi trường Render (`render.yaml` đã cấu hình sẵn `5000`) và khởi động lại backend để reset bộ đếm trong RAM.
