# HƯỚNG DẪN DEMO SẢN PHẨM TOÀN DIỆN (A–Z) — BLUEMOON APARTMENT MANAGEMENT SYSTEM

Tài liệu duy nhất tổng hợp toàn bộ hướng dẫn cài đặt môi trường, dữ liệu nền, kịch bản trình diễn chi tiết (**Full Demo 10–12 phút** & **Express Demo 5–7 phút**), tờ ghi chú nhanh (Cheat Sheet), Q&A bảo vệ đồ án và xử lý sự cố cho hệ thống **Quản lý Chung cư & Thu phí BlueMoon (IT3180 – NMCNPM)**.

Toàn bộ lệnh, tên biến môi trường, mã căn hộ, hộ khẩu, hóa đơn và 2 file CSV mẫu trong thư mục `demo/` đã được đối chiếu **khớp 100% với nhánh `main` (`cdd6165`)** và `backend/prisma/seed.js`.

**Tệp đính kèm trong `demo/`:**
- `demo/DEMO_GUIDE.md` — Tài liệu hướng dẫn duy nhất này
- `demo/mau-thu-ho-co-loi-test.csv` — File bảng kê **có lỗi** (4 dòng: nước chỉ số mới `<` cũ, căn `9999` không tồn tại) để demo Preview bắt lỗi
- `demo/mau-thu-ho-2027-01.csv` — File bảng kê **hợp lệ** (9 dòng cho 3 căn `601`, `K101`, `P3001`) để demo Import kỳ `2027-01`

---

## 1. Tổng quan & Khung thời gian trình bày

Hệ thống phục vụ **Ban quản trị (BQT) Chung cư BlueMoon** (30 tầng tại ngã tư Văn Phú: ki-ốt tầng 1, tầng đế thương mại, 24 tầng nhà ở và penthouse tầng 30) gồm đầy đủ **v1.0 (Cư dân & Tài chính cốt lõi)** và **v2.0 (Phương tiện gửi xe & Thu hộ Điện–Nước–Internet)**.

| Chế độ trình bày | Thời lượng | Phần thực hiện | Mục tiêu chính |
|---|---:|---|---|
| **Full Demo (Bảo vệ / Quay video)** | **10–12 phút** | Phần 1 → Phần 7 | Trình diễn đủ 3 vai trò RBAC, toàn bộ luồng v1.0 + v2.0, kiểm chứng AuditLog và trả lời Q&A |
| **Express Demo (Giới hạn giờ)** | **5–7 phút** | Phần 1 → 2 (nhanh) → 3 (rút gọn) → 5 → 6 | Nhấn mạnh Dual-Token + RBAC, Cư dân, Thu phí chống trùng + Hủy phiếu, và luồng v2.0 |

---

## 2. Hướng dẫn Cài đặt & Khởi động từ A–Z

### 2.1. Yêu cầu môi trường
- **Node.js:** `>= 20.x` (khuyến nghị Node 20/22 LTS) kèm `npm`.
- **PostgreSQL:** `>= 15.x` đang chạy local (cổng `5432`) hoặc Supabase.
  > **Lưu ý trên Windows:** Khi tự tạo DB PostgreSQL local, nên tạo bằng collation **ICU `vi-VN` (UTF-8)** (`--template=template0 --encoding=UTF8 --locale-provider=icu --icu-locale=vi-VN`) để tìm kiếm tiếng Việt không phân biệt hoa thường (`KẾ TOÁN` ↔ `Kế toán`, `nguyễn` ↔ `Nguyễn`) hoạt động chuẩn xác.
- **Git:** Đã clone repo `IT3180-bluemoon`.

### 2.2. Bước 1 — Cài đặt dependencies
Chạy tại thư mục gốc repository:
```powershell
npm.cmd run install:all
```

### 2.3. Bước 2 — Tạo file môi trường `.env`
**File `backend/.env`:** (sao chép từ `backend/.env.example`)
```env
NODE_ENV=development
PORT=4000

FRONTEND_URL=http://localhost:5173
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/bluemoon?schema=public"
DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:5432/bluemoon?schema=public"

JWT_ACCESS_SECRET="local-dev-bluemoon-access-secret-2026-min-32-chars"
JWT_REFRESH_SECRET="local-dev-bluemoon-refresh-secret-2026-min-32-chars"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Nới giới hạn Rate Limiter (mặc định 300 -> 5000) để không chạm HTTP 429 khi demo/test nhanh
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=5000
```
*(Lưu ý: Cookie `Secure` và `SameSite=None` tự động bật theo `NODE_ENV=production` trong `backend/src/lib/token.js`, không cần biến `COOKIE_SECURE`.)*

**File `frontend/.env`:** (sao chép từ `frontend/.env.example`)
```env
VITE_API_BASE_URL=http://localhost:4000/api
VITE_USE_MOCK=false
```
> **Quan trọng:** Frontend đọc **`VITE_API_BASE_URL`** (không phải `VITE_API_URL`) và **`VITE_USE_MOCK=false`** để tắt dữ liệu MSW mock khi nối backend thật.

*(Nếu triển khai cloud **Supabase**: `DATABASE_URL` dùng Transaction Pooler cổng `6543?pgbouncer=true&connection_limit=1`, còn `DIRECT_URL` dùng Direct Connection cổng `5432` cho migrate/seed.)*

### 2.4. Bước 3 — Prisma Generate, Migrate & Nạp dữ liệu sạch
```powershell
npm.cmd --prefix backend run prisma:generate
npx.cmd --prefix backend prisma migrate deploy
npm.cmd --prefix backend run prisma:reset-seed
```
Lệnh `prisma migrate deploy` áp dụng đủ **3 migrations**:
1. `20261215105454_init`
2. `20261222120000_unique_active_vehicle_license_plate`
3. `20261223094357_tune_composite_indexes`

*(Ghi chú: Trên nhánh `main` hiện dùng **`prisma:reset-seed`** chạy `backend/prisma/resetSeed.js` → `seed.js`. Nếu sau này nhóm merge thêm script `prisma:seed-demo` thì có thể chuyển sang dùng để có thêm dữ liệu nhiều tháng.)*

### 2.5. Bước 4 — Khởi động Backend + Frontend & Xác minh nhanh
```powershell
npm.cmd run dev
```
- **Frontend Web:** `http://localhost:5173/login`
- **Backend API Health Check:** `http://localhost:4000/api/health` → phải trả `status: "ok"`, `database: "up"`
- **Reset lại dữ liệu sạch sau khi chạy thử:** chạy lại `npm.cmd --prefix backend run prisma:reset-seed` (~2 giây) rồi bấm **F5** trên trình duyệt (không cần tắt `npm run dev`).

---

## 3. Tài khoản & Dữ liệu nền thực tế sau `prisma:reset-seed`

### 3.1. Tài khoản đăng nhập (mật khẩu chung: `BlueMoon@2026`)
| Username | Vai trò (`role`) | Trạng thái | Mục đích trong buổi Demo |
|---|---|---|---|
| `admin` | `ADMIN` | `ACTIVE` | Dashboard KPI, tạo & Soft-Disable `staff.tuan`, xem `/audit-logs` & `/fee-types/history` |
| `staff` | `STAFF` | `ACTIVE` | Chứng minh RBAC ẩn menu Tài chính/Admin, quản lý căn hộ, hộ khẩu, tách hộ, tạm vắng, xuất công an, xe |
| `accountant` | `ACCOUNTANT` | `ACTIVE` | Khoản thu, thu tiền (`Idempotency-Key`), hủy phiếu, xuất Hình 1-1, kỳ thu `2027-01` & đối soát v2.0 |

### 3.2. Tóm tắt dữ liệu có sẵn trong DB
- **4 căn hộ:** `K101` (`KIOSK`, tầng 1, `120 m²`, `OCCUPIED`), `601` (`RESIDENTIAL`, tầng 6, `75.5 m²`, `OCCUPIED`), `602` (`RESIDENTIAL`, tầng 6, `75.5 m²`, **`VACANT`**), `P3001` (`PENTHOUSE`, tầng 30, `185 m²`, `OCCUPIED`).
- **3 hộ khẩu & 4 nhân khẩu:**
  - `HK-K101` (căn `K101`): chủ hộ `Trần Thị Bình` (`001092000002`)
  - `HK-601` (căn `601`): chủ hộ `Nguyễn Văn An` (`001090000001`) + vợ `Lê Thị Dung` (`001094000004`)
  - `HK-P3001` (căn `P3001`): chủ hộ `Phạm Minh Cường` (`001085000003`)
- **8 khoản thu (`FeeType`):** `SERVICE_FEE` (`5.000đ/m²`), `MANAGEMENT_FEE` (`7.000đ/m²`), `PARKING_MOTORBIKE` (`70.000đ`), `PARKING_CAR` (`1.200.000đ`), `VOLUNTARY_POOR_FUND` (*Quỹ vì người nghèo*), và 3 khoản thu hộ (`UTILITY_ELECTRICITY`, `UTILITY_WATER`, `UTILITY_INTERNET`).
- **5 phương tiện:** 4 xe đang gửi (`29B1-601.01`, `29B1-601.02` của `HK-601`; `30K-101.68` của `HK-K101`; `30A-300.01` của `HK-P3001`) + 1 xe đã ngừng gửi (`29H1-300.99` của `HK-P3001`).
- **Kỳ thu `2026-10` (`OPEN`):**
  - 3 hóa đơn: `INV-2026-10-HK-601` (`PAID`), `INV-2026-10-HK-K101` (`PARTIAL`, đã thu `2.000.000đ`), `INV-2026-10-HK-P3001` (`UNPAID`).
  - 9 bản ghi `UtilityBill`: căn `601` (`PAID`), `K101` (`BILLED`), `P3001` (`IMPORTED`).
  - 3 phiếu thu: `PT-2026-10-001`, `PT-2026-10-002`, `PT-2026-10-VOL-001` (góp Quỹ vì người nghèo `500.000đ`).

---

## 4. Kịch bản Demo từng bước (Full Demo 10–12 phút)

### Phần 1 — Đăng nhập & Dashboard tổng quan (`admin`, ~1.5 phút)
1. Mở `http://localhost:5173/login`, đăng nhập `admin` / `BlueMoon@2026`.
2. **Điểm nhấn kỹ thuật:** Dual-Token JWT lưu trong **HttpOnly Cookie** (chống XSS), Refresh Token lưu dạng hash SHA-256 trong `refresh_tokens`.
3. Tại `/` (**Dashboard KPI**):
   - Quy mô: **`3 / 4` căn hộ đang ở** (`1` trống là `602`), **`3` hộ khẩu**, **`4` nhân khẩu**, **`4` xe đang gửi**.
   - Tài chính: Tổng phải thu, Tổng đã thu (chỉ tính `COMPLETED`), Công nợ tồn, Tỷ lệ hoàn thành kỳ `2026-10`, Tổng quỹ tự nguyện **`500.000đ`**.
   - 2 biểu đồ Recharts phía dưới: cột doanh thu/công nợ kỳ `2026-10` và tổng hợp *Quỹ vì người nghèo*.

### Phần 2 — Quản trị tài khoản BQT, Soft-Disable & Audit Log (`admin`, ~1.5 phút)
1. Vào `/users` (**Quản lý tài khoản**):
   - Nhấn **Tạo tài khoản** tạo nhanh nhân sự thử việc:
     - Username: `staff.tuan` | Họ tên: `Nguyễn Minh Tuấn` | Email: `tuan@bluemoon.local` | Vai trò: `STAFF` | Mật khẩu: `BlueMoon@2026`
   - Bấm **Vô hiệu hóa** trên dòng `staff.tuan` → xác nhận (Soft-Disable chuyển `DISABLED`, **không xóa cứng** để bảo toàn lịch sử `AuditLog` & `Payment.collectedById`).
   - *(Tùy chọn mở tab Ẩn danh)*: Thử đăng nhập `staff.tuan` → bị chặn ngay `401` nhờ middleware `verifyActiveUser` + thu hồi toàn bộ `RefreshToken`.
2. Mở `/fee-types/history` (**Lịch sử đơn giá**) và `/audit-logs` (**Nhật ký kiểm toán**) → chỉ vào bản ghi tạo/vô hiệu hóa `staff.tuan` vừa phát sinh.

### Phần 3 — Nghiệp vụ Cư dân v1.0 & Xuất Cơ quan chức năng (`staff`, ~2 phút)
1. Đăng xuất `admin`, đăng nhập `staff` / `BlueMoon@2026`.
   - **Điểm nhấn RBAC:** Sidebar tự động ẩn nhóm *Hệ thống* (`/users`, `/audit-logs`), *Thu phí*, *Xuất báo cáo tài chính*, *Tính phí gửi xe*, *Import thu hộ*.
2. Vào `/apartments` (**Căn hộ**):
   - Lọc `Trống (VACANT)` → thấy căn trống `602`.
   - Nhấn **Thêm căn hộ** tạo sẵn thêm 1 căn trống để dùng cho bước Tách hộ: Mã `1205` | Tầng `12` | Diện tích `82` m² | Loại `RESIDENTIAL` (Nhà ở).
3. Vào `/households` (**Hộ khẩu**):
   - Nhấn **Thêm hộ khẩu**: Mã hộ `HK-602` | Căn `602` | Ngày vào `2026-12-24` | Chủ hộ `Hoàng Văn Minh` | CCCD `001099002026` | NS `1989-04-12` → **Lưu hộ khẩu**.
   - Chỉ ra căn `602` tự động chuyển sang **`Đang ở (OCCUPIED)`** trong cùng `prisma.$transaction`.
4. Nhấn **Chi tiết** hộ `HK-601` (`/households/:id`):
   - Bấm **Tách hộ khẩu** → chọn thành viên `Lê Thị Dung` → chọn căn trống `1205` → nhập mã hộ mới `HK-1205` → xác nhận (tự động ghi `ResidentHistory (SPLIT)` qua `DomainEventBus`).
5. Vào `/temporary-residences` → nhấn **Đăng ký mới** khai báo nhanh 1 hồ sơ **Tạm vắng** (VD: `Nguyễn Văn An`, từ `2026-12-24` đến `2027-01-05`, lý do `Công tác ngắn ngày`).
6. Lướt nhanh `/residents/history` (**Biến động nhân khẩu** — hiển thị ngay lịch sử `MOVE_IN` & `SPLIT`).
7. Vào `/reports/authority` (**Xuất cơ quan chức năng**) → bấm **Xuất Excel (.xlsx)** và mở nhanh file tải về.

### Phần 4 — Quản lý Phương tiện gửi xe v2.0 (`staff`, ~1 phút)
1. Vào `/vehicles` (**Phương tiện gửi xe**):
   - Chỉ ra **4 xe đang gửi** và **1 xe đã ngừng gửi** (`29H1-300.99` — soft-unregister giữ lịch sử đối chiếu phí).
   - Bấm **Đăng ký xe**: Hộ `HK-P3001` | Biển số `30E-555.66` | Loại `Xe máy (MOTORBIKE)` → **Đăng ký phương tiện**.
   - *(Nói thêm)*: Partial Unique Index ở PostgreSQL chặn đăng ký trùng biển đang hoạt động (`29B1-601.01` → `409 DUPLICATE_LICENSE_PLATE`), nhưng cho phép đăng ký lại biển đã ngừng gửi (`29H1-300.99`).

### Phần 5 — Nghiệp vụ Tài chính v1.0 (`accountant`, ~2.5 phút)
1. Đăng xuất `staff`, đăng nhập `accountant` / `BlueMoon@2026`.
2. Vào `/fee-types` (**Khoản thu**): giải thích 4 nhóm (`MANDATORY`, `PARKING`, `VOLUNTARY`, `UTILITY`), khung giá Phí dịch vụ (`2.500–16.500đ/m²`) / Phí quản lý (`>= 7.000đ/m²`), và **snapshot `feeName`/`unitPrice`** trên `InvoiceItem`.
3. Vào `/payments/collect` (**Thu phí**):
   - Chọn hộ `HK-P3001`, hóa đơn `INV-2026-10-HK-P3001` (đang `Chưa thu`).
   - Nhập số tiền nộp một phần: `1000000` đ, người nộp: `Phạm Minh Cường` → **Kiểm tra phiếu** → **Xác nhận**.
   - **Điểm nhấn:** Header `Idempotency-Key` duy nhất chống bấm đúp; hệ thống mở `/receipts/:id` (hỗ trợ in biên lai) và `InvoiceStatusObserver` tự động chuyển hóa đơn `UNPAID → PARTIAL`.
4. Vào `/payments/history` (**Lịch sử thu**) → bấm **Hủy phiếu** trên phiếu vừa thu, lý do `"Ghi nhầm số tiền nộp"` → **Xác nhận** → phiếu chuyển `Đã hủy (VOIDED)`, **không xóa cứng**, công nợ hóa đơn `INV-2026-10-HK-P3001` tự động hoàn nguyên.
5. Vào `/voluntary-campaigns` (**Quỹ tự nguyện**) và `/reports/export` (**Xuất báo cáo**):
   - Xuất **Báo cáo quỹ tự nguyện (.xlsx)** (chuẩn biểu mẫu **Hình 1-1**: cột động theo quỹ + Tổng cộng + Ký nhận).
   - Chọn kỳ `2026-10`, xuất **Báo cáo tháng (.xlsx / .csv)** (minh họa **Strategy Pattern** `ExcelExportStrategy` / `CsvExportStrategy`).
6. Vào `/debt-lookup` (**Tra cứu công nợ**): lọc kỳ `2026-10` → thấy ngay `HK-K101` (`PARTIAL`) và `HK-P3001` (`UNPAID`).

### Phần 6 — Luồng mở rộng v2.0 End-to-End (`accountant`, ~2.5 phút)
1. Vào `/billing-periods` (**Kỳ thu và hóa đơn**):
   - Bấm **Tạo kỳ thu**: Tháng `2027-01` | Hạn nộp `2027-02-15` → **Lưu kỳ thu**.
   - Mở chi tiết kỳ `2027-01` → bấm **Phát hành hóa đơn** → **Xác nhận**.
2. Vào `/parking-fees` (**Tổng hợp phí gửi xe**):
   - Chọn kỳ `2027-01` → bấm **Tính phí gửi xe kỳ thu** → **Xác nhận tính phí** (`ParkingFeeStrategy`: `70.000đ`/xe máy, `1.200.000đ`/ô tô, tự gộp vào hóa đơn từng hộ).
3. Vào `/utilities/import` (**Import thu hộ dịch vụ**):
   - Chọn kỳ `2027-01`.
   - **Bước 1 (Demo bắt lỗi):** Upload **`demo/mau-thu-ho-co-loi-test.csv`** → bấm **Kiểm tra & Xem trước** → hệ thống báo rõ lỗi dòng 2 (chỉ số mới `105 < 120`) và dòng 4 (căn hộ `9999` không tồn tại), **chặn Commit**.
   - **Bước 2 (Import sạch):** Upload **`demo/mau-thu-ho-2027-01.csv`** → **Kiểm tra & Xem trước** (**9/9 dòng hợp lệ** cho `601`, `K101`, `P3001`) → **Xác nhận phát hành thu hộ**.
4. Vào `/payments/collect` (**Thu phí**):
   - Thu đủ hóa đơn `INV-2027-01-HK-601` (gồm phí dịch vụ/quản lý + phí gửi xe + thu hộ Điện–Nước–Internet trong **1 phiếu thu duy nhất**).
5. Vào `/utilities/reconciliation` (**Đối soát thu hộ**):
   - Chọn kỳ `2027-01` → 3 dòng Điện–Nước–Internet của căn `601` đã tự động chuyển **`Đã thu hộ (PAID)`** (nhờ `InvoiceStatusObserver`), tổng thu hộ **tách bạch hoàn toàn** với doanh thu vận hành BQT.
   - Bấm **Xuất bảng đối soát (.xlsx)**.

### Phần 7 — Chốt Audit Log & Reset (`admin`, ~1 phút)
1. Đăng nhập lại `admin`, mở `/audit-logs` cho thấy đầy đủ dấu vết thao tác suốt buổi demo.
2. Reset sạch sau khi tập duyệt / trước khi lên bảo vệ:
```powershell
npm.cmd --prefix backend run prisma:reset-seed
```

---

## 5. Tờ Ghi Chú Nhanh (Cheat Sheet Copy-Paste)

| Bước demo | Màn hình | Giá trị nhập nhanh |
|---|---|---|
| Tạo & khóa user | `/users` | `staff.tuan` \| `Nguyễn Minh Tuấn` \| `tuan@bluemoon.local` \| `STAFF` \| `BlueMoon@2026` → **Vô hiệu hóa** |
| Thêm căn trống | `/apartments` | Mã `1205` \| Tầng `12` \| `82` m² \| `RESIDENTIAL` |
| Thêm hộ mới | `/households` | `HK-602` \| Căn `602` \| `2026-12-24` \| `Hoàng Văn Minh` \| `001099002026` \| `1989-04-12` |
| Tách hộ | `/households` → `HK-601` | Chọn `Lê Thị Dung` → Căn `1205` \| Mã hộ `HK-1205` |
| Đăng ký xe | `/vehicles` | Hộ `HK-P3001` \| `30E-555.66` \| `Xe máy` \| `2026-12-24` |
| Thu 1 phần | `/payments/collect` | `INV-2026-10-HK-P3001` \| `1000000` \| `Phạm Minh Cường` |
| Hủy phiếu | `/payments/history` | Lý do: `Ghi nhầm số tiền nộp` |
| Tạo kỳ v2.0 | `/billing-periods` | `2027-01` \| Hạn `2027-02-15` → **Phát hành hóa đơn** |
| Import lỗi | `/utilities/import` | `demo/mau-thu-ho-co-loi-test.csv` |
| Import sạch | `/utilities/import` | `demo/mau-thu-ho-2027-01.csv` (9/9 hợp lệ) |
| Thu gộp v2.0 | `/payments/collect` | `INV-2027-01-HK-601` (thu đủ) → kiểm tra `/utilities/reconciliation` |

**5 từ khóa kỹ thuật ăn điểm khi thuyết trình:**
1. **Dual-Token HttpOnly Cookie + Soft-Disable** (`verifyActiveUser`)
2. **Snapshot đơn giá trên `InvoiceItem`** (đổi giá không lệch hóa đơn cũ)
3. **`Idempotency-Key` + `prisma.$transaction`** (chống thu trùng, đảm bảo ACID)
4. **Partial Unique Index biển số active + chuẩn ngày `Asia/Ho_Chi_Minh`**
5. **5 Design Patterns** (Singleton, MVC, Repository, Strategy, Observer) + **4 tầng test tự động** (55 Unit + 11 Integration 427 ca + 34 Vitest 290 ca + Playwright E2E)

---

## 6. Câu hỏi thường gặp khi Bảo vệ (Q&A)

| Câu hỏi giảng viên | Gợi ý trả lời trọng tâm |
|---|---|
| **1. Sao chỉ có 3 vai trò BQT mà không có tài khoản cư dân?** | Theo đặc tả đề bài IT3180, BlueMoon là phần mềm quản trị **nội bộ BQT**. Cư dân là đối tượng dữ liệu được quản lý, không tự đăng ký tài khoản; tài khoản nhân sự BQT do `ADMIN` cấp & phân quyền RBAC. |
| **2. Kế toán bấm đúp Xác nhận thu tiền hoặc rớt mạng gửi lặp thì sao?** | Frontend gửi header `Idempotency-Key` (UUID) duy nhất; Backend kiểm tra cột `idempotency_key` (`@unique`) trong `prisma.$transaction`, đảm bảo chỉ ghi nhận đúng 1 phiếu thu. |
| **3. Tăng đơn giá Phí dịch vụ tháng sau có làm lệch hóa đơn cũ không?** | **Không.** `InvoiceItem` lưu snapshot `feeName` và `unitPrice` tại thời điểm lập hóa đơn; thay đổi giá mới được ghi riêng vào `AuditLog`. |
| **4. 5 Design Patterns nằm ở đâu trong code?** | **Singleton** (`PrismaService`, `DomainEventBus`), **MVC** (4 lớp BE + Pages/Context/Services FE), **Repository** (`I*Repository`/`Prisma*Repository`), **Strategy** (`IFeeCalculationStrategy` + `IReportExportStrategy`), **Observer** (`AuditLogObserver`, `InvoiceStatusObserver`). |
| **5. Doanh thu BQT và tiền thu hộ Điện–Nước–Internet có bị lẫn không?** | **Không.** `GET /api/stats/v2-summary` và `GET /api/reports/export/utilities` tách bạch hoàn toàn doanh thu vận hành/gửi xe BQT với bảng `utility_bills` thu hộ theo 3 trạng thái `IMPORTED`/`BILLED`/`PAID`. |

---

## 7. Xử lý sự cố thường gặp (Troubleshooting)

| Triệu chứng | Nguyên nhân | Cách khắc phục |
|---|---|---|
| `P1001: Can't reach database server` | PostgreSQL chưa chạy hoặc sai URL trong `backend/.env` | Bật PostgreSQL cổng `5432`, kiểm tra `DATABASE_URL` & `DIRECT_URL` |
| Tìm kiếm tiếng Việt có dấu bị lệch hoa/thường | DB local tạo bằng locale `C` mặc định trên Windows | Tạo lại DB với `--template=template0 --encoding=UTF8 --locale-provider=icu --icu-locale=vi-VN` |
| `HTTP 429 Too Many Requests` | Chạm giới hạn mặc định `300` req / 15 phút | Đặt `RATE_LIMIT_MAX=5000` trong `backend/.env` rồi restart `npm run dev` |
| FE vẫn hiện dữ liệu mock hoặc gọi sai URL | Sai tên biến môi trường ở `frontend/.env` | Dùng đúng `VITE_API_BASE_URL=http://localhost:4000/api` và `VITE_USE_MOCK=false` |
| `EADDRINUSE` cổng `4000` / `5173` | Tiến trình Node cũ còn chạy ngầm | Tắt tiến trình cũ chiếm cổng rồi chạy lại `npm run dev` |
| Demo bản Render Free bị chậm 30–50s đầu | Cold start sau 15 phút không có traffic | Mở trước `https://<render-url>/api/health` 1–2 phút trước giờ bảo vệ |
