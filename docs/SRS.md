# ĐẶC TẢ YÊU CẦU PHẦN MỀM (SOFTWARE REQUIREMENTS SPECIFICATION — SRS)
## HỆ THỐNG QUẢN LÝ CHUNG CƯ & THU PHÍ BLUEMOON

| Thuộc tính | Thông tin |
|---|---|
| **Tên hệ thống** | BlueMoon Apartment Management System |
| **Học phần** | IT3180 – Nhập môn Công nghệ Phần mềm (HUST) |
| **Phiên bản tài liệu** | v2.0 (Final Release Sync — **v1.0** & **v2.0**) |
| **Người chủ trì (Owner)** | TV2 — Backend Dev 2 (Cư dân, Thống kê & CI/CD) |
| **Phối hợp rà soát** | TV1 (BE Lead — DB & Security), TV3 (BE Tài chính), TV6 (QA/PM) |
| **Tài liệu liên quan** | `docs/PRODUCT_VISION.md`, `backend/prisma/schema.prisma`, `docs/api/openapi.yaml`, `docs/diagrams/deployment-diagram.md` |
| **Cập nhật lần cuối** | 2026-12-22 |

---

## 1. Giới thiệu (Introduction)

### 1.1. Mục đích tài liệu
Tài liệu này đặc tả chi tiết các yêu cầu chức năng (**Functional Requirements — FR**), yêu cầu phi chức năng (**Non-Functional Requirements — NFR**), mô hình dữ liệu, giao diện API, quy tắc nghiệp vụ và phân quyền RBAC của hệ thống **BlueMoon**. Đây là cơ sở thống nhất để đội ngũ **3 Backend – 2 Frontend – 1 QA Automation** phát triển song song, thiết kế sơ đồ UML, xây dựng bộ kiểm thử tự động và nghiệm thu sản phẩm cuối kỳ.

### 1.2. Phạm vi hệ thống
Hệ thống số hóa toàn diện quy trình nghiệp vụ nội bộ của **Ban quản trị (BQT) Chung cư BlueMoon** (ngã tư Văn Phú, 30 tầng: 1 tầng kiot, 4 tầng đế, 24 tầng nhà ở, 1 tầng penthouse) qua 2 phiên bản:
- **Phiên bản v1.0 (Sprint 1):** Xác thực & Phân quyền RBAC (`ADMIN`, `ACCOUNTANT`, `STAFF`), Quản lý tài khoản & Audit Log, Căn hộ – Hộ khẩu – Nhân khẩu – Tạm trú/Tạm vắng, Danh mục khoản thu & Định mức đơn giá, Kỳ thu tháng – Quỹ tự nguyện – Thu phí – Biên lai – Hủy phiếu, Dashboard KPI – Tra cứu công nợ – Xuất Excel/CSV.
- **Phiên bản v2.0 (Sprint 2):** Quản lý Phương tiện & Phí gửi xe hàng tháng (70.000đ/xe máy, 1.200.000đ/ô tô), Import & Đối soát Thu hộ Điện – Nước – Internet, Thống kê & Báo cáo tách bạch doanh thu vận hành và thu hộ.

### 1.3. Thuật ngữ & Chữ viết tắt
| Thuật ngữ | Giải thích |
|---|---|
| **BQT** | Ban quản trị chung cư BlueMoon |
| **RBAC** | Role-Based Access Control — Phân quyền theo vai trò (`ADMIN`, `ACCOUNTANT`, `STAFF`) |
| **Soft-Disable** | Vô hiệu hóa tài khoản bằng cờ `status = DISABLED`, không xóa cứng bản ghi `User` |
| **Idempotency-Key** | Khóa duy nhất do client gửi kèm mỗi yêu cầu thu tiền nhằm ngăn ghi trùng giao dịch khi gửi lặp |
| **Snapshot** | Lưu cố định `feeName` và `unitPrice` trên `InvoiceItem` tại thời điểm lập hóa đơn để không bị ảnh hưởng khi đổi đơn giá sau này |
| **ACID** | Atomicity, Consistency, Isolation, Durability — Đảm bảo nguyên tử bằng `prisma.$transaction` |

---

## 2. Mô tả tổng quan hệ thống (Overall Description)

### 2.1. Kiến trúc triển khai & Công nghệ
- **Frontend (Vercel):** SPA xây dựng bằng **React 18 (JavaScript) + Vite + Tailwind CSS + React Router + Axios + Zod**, tổ chức theo mô hình MVC phía Client (`Pages/Components` ↔ `Context/Hooks` ↔ `Services`).
- **Backend (Render / Railway):** REST API xây dựng bằng **Node.js + Express (JavaScript) + Prisma ORM + Zod + ExcelJS**, tổ chức chặt chẽ 4 lớp (`Routes → Controllers → Services → Repositories`).
- **Database (Supabase PostgreSQL):** 15 bảng chuẩn hóa (13 bảng v1.0 + 2 bảng v2.0) và 15 kiểu liệt kê (`enum`), quản lý qua Prisma Migrations.
- **5 Design Patterns bắt buộc:**
  1. **Singleton:** `PrismaService` (`backend/src/lib/prisma.js`), `DomainEventBus` (`backend/src/events/DomainEventBus.js`).
  2. **MVC Architecture:** Phân tầng rõ ràng cả Backend và Frontend.
  3. **Repository:** Các interface `I*Repository` và lớp `Prisma*Repository` tiêm vào Service qua constructor, phục vụ Unit Test độc lập không phụ thuộc DB.
  4. **Strategy:** `IFeeCalculationStrategy` (4 chiến lược tính phí: `AreaBasedFeeStrategy`, `VoluntaryFeeStrategy`, `ParkingFeeStrategy`, `UtilityImportFeeStrategy`) và `IReportExportStrategy` (`ExcelExportStrategy`, `CsvExportStrategy`).
  5. **Observer:** `DomainEventBus` phát sự kiện tới `AuditLogObserver` và `InvoiceStatusObserver`.

### 2.2. Vai trò người dùng & Ma trận Phân quyền tổng quát (RBAC)

| Phân hệ / Nhóm chức năng | `ADMIN` | `ACCOUNTANT` | `STAFF` |
|---|:---:|:---:|:---:|
| Đăng nhập, Đăng xuất, Refresh phiên, Xem hồ sơ, Đổi mật khẩu | Có | Có | Có |
| Quản lý tài khoản BQT (Cấp mới, Đổi vai trò, Soft-Disable/Mở khóa) | Có | Không | Không |
| Xem nhật ký kiểm toán (`AuditLog`) | Có | Không | Không |
| Xem danh sách Căn hộ, Hộ khẩu, Nhân khẩu, Phương tiện | Có | Có | Có |
| Thêm/Sửa Căn hộ, Hộ khẩu, Tách hộ, Đổi chủ hộ, Nhân khẩu, Tạm trú/Vắng | Có | Không | Có |
| Xuất gói dữ liệu cư trú cho Cơ quan chức năng | Có | Không | Có |
| Quản lý Phương tiện gửi xe (Thêm/Sửa/Ngừng gửi — v2.0) | Có | Không | Có |
| Quản lý Khoản thu, Định mức đơn giá & Đợt quỹ tự nguyện (`FeeType`) | Xem/Toàn quyền | Có | Xem |
| Tạo/Phát hành/Chốt Kỳ thu tháng, Tính phí gửi xe (v2.0) | Có | Có | Không |
| Thu phí, Xuất biên lai, Hủy phiếu thu có lý do | Có | Có | Không |
| Import & Đối soát bảng kê Điện – Nước – Internet (v2.0) | Có | Có | Không |
| Xem Dashboard KPI & Tra cứu công nợ | Có | Có | Có |
| Xem Thống kê theo kỳ, Quỹ tự nguyện, Thống kê v2 & Xuất báo cáo Excel/CSV | Có | Có | Không |

---

## 3. Yêu cầu Chức năng chi tiết (Functional Requirements)

### 3.1. Phân hệ 1 — Xác thực, Tài khoản BQT & Kiểm toán hệ thống (v1.0 — 11 APIs)

| Mã FR | Tên chức năng | Đặc tả quy tắc nghiệp vụ & Đầu vào/Đầu ra |
|---|---|---|
| **FR-01** | Đăng nhập / Đăng xuất / Làm mới phiên | `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`. Mật khẩu kiểm tra qua `bcryptjs`; cấp Access Token + Refresh Token lưu trong **HttpOnly Secure Cookie**; bảng `refresh_tokens` lưu SHA-256 hash + `isRevoked` + `expiresAt`. Áp dụng `express-rate-limit` chống brute-force. |
| **FR-02** | Hồ sơ cá nhân & Đổi mật khẩu | `GET /api/auth/me`, `PATCH /api/auth/change-password`, `PATCH /api/users/profile`. Khi đổi mật khẩu phải xác thực mật khẩu cũ, cập nhật `passwordChangedAt` và thu hồi các `RefreshToken` cũ để vô hiệu hóa phiên cũ. |
| **FR-03** | Quản lý tài khoản BQT & Soft-Disable | `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status` (chỉ `ADMIN`). Không xóa cứng `User`; khi chuyển `status = DISABLED`, tự động thu hồi toàn bộ `RefreshToken` (`isRevoked = true`) và middleware `verifyActiveUser` chặn ngay các Access Token còn hạn. Tự động ghi `AuditLog`. |
| **FR-04** | Tra cứu Nhật ký kiểm toán | `GET /api/audit-logs` (chỉ `ADMIN`). Lọc theo `actorId`, `action`, `entityType`, khoảng thời gian, có phân trang. |

### 3.2. Phân hệ 2 — Quản lý Căn hộ, Hộ khẩu, Nhân khẩu & Tạm trú/Tạm vắng (v1.0 — 16 APIs)

| Mã FR | Tên chức năng | Đặc tả quy tắc nghiệp vụ & Đầu vào/Đầu ra |
|---|---|---|
| **FR-05** | Quản lý danh mục Căn hộ | `GET /api/apartments`, `POST /api/apartments`. Quản lý `code` (duy nhất, VD: `K101`, `601`, `P3001`), `floor` (1–30), `areaSqm` (> 0), `type` (`KIOSK`, `PODIUM`, `RESIDENTIAL`, `PENTHOUSE`), `status` (`VACANT`, `OCCUPIED`). Hỗ trợ lọc theo tầng, loại, trạng thái và tìm kiếm mã căn hộ. |
| **FR-06** | Quản lý Hồ sơ Hộ khẩu | `GET /api/households`, `GET /api/households/:id`, `POST /api/households`, `PATCH /api/households/:id`. Mỗi hộ gắn với 1 căn hộ, có `householdCode` duy nhất, `headResidentId`, `status` (`ACTIVE`/`MOVED_OUT`), `moveInDate`, `moveOutDate`. Tạo hộ mới tự động cập nhật `Apartment.status = OCCUPIED` trong transaction; khi không còn hộ `ACTIVE` tại căn hộ thì cập nhật lại `VACANT`. |
| **FR-07** | Tách hộ khẩu | `POST /api/households/:id/split`. Thực hiện trong `prisma.$transaction`: tạo hộ khẩu mới tại căn hộ đích, chuyển danh sách `residentIds` được chọn từ hộ cũ sang hộ mới (không được tách toàn bộ khi chưa xử lý chủ hộ cũ), chỉ định `newHeadResidentId`, tự động ghi bản ghi `ResidentHistory` (`changeType = 'SPLIT'`) và phát sự kiện `RESIDENCY_CHANGED`. |
| **FR-08** | Đổi chủ hộ | `PATCH /api/households/:id/change-head`. Thực hiện trong `prisma.$transaction`: xác nhận nhân khẩu mới thuộc cùng hộ và `isActive = true`, cập nhật `Household.headResidentId`, điều chỉnh `relationshipToHead`, tự động ghi `ResidentHistory` (`changeType = 'CHANGE_HEAD'`) và phát sự kiện `RESIDENCY_CHANGED`. |
| **FR-09** | Quản lý Nhân khẩu & Biến động | `GET /api/residents`, `POST /api/residents`, `PATCH /api/residents/:id`, `DELETE /api/residents/:id`, `GET /api/residents/history`. Chống trùng `cccd` (409); `DELETE` thực hiện soft-delete (`isActive = false`, `residencyStatus = MOVED_OUT`) và **từ chối (409)** nếu nhân khẩu đang là `headResidentId` của hộ (phải đổi chủ hộ trước). Mọi thao tác thêm/sửa trạng thái/chuyển đi tự động lưu `ResidentHistory` kèm `recordedById`. |
| **FR-10** | Quản lý Tạm trú / Tạm vắng | `GET /api/temporary-residences`, `POST /api/temporary-residences`, `PATCH /api/temporary-residences/:id`. Phân loại `TEMPORARY_RESIDENCE` / `TEMPORARY_ABSENCE`, kiểm tra `endDate >= startDate` (nếu có `endDate`), quản lý trạng thái `ACTIVE` / `EXPIRED` / `CANCELLED` và đồng bộ `Resident.residencyStatus` trong transaction. |
| **FR-11** | Xuất gói dữ liệu cho Cơ quan chức năng | `GET /api/residents/authority-export`. Tổng hợp danh sách hộ khẩu, nhân khẩu đang cư trú và hồ sơ tạm trú/tạm vắng theo bộ lọc; hỗ trợ trả về JSON hoặc tải file `.xlsx`/`.csv` thông qua `IReportExportStrategy`. |

### 3.3. Phân hệ 3 — Quản lý Khoản thu & Định mức đơn giá (v1.0 — 6 APIs)

| Mã FR | Tên chức năng | Đặc tả quy tắc nghiệp vụ & Đầu vào/Đầu ra |
|---|---|---|
| **FR-12** | Danh mục Khoản thu & Đơn giá | `GET /api/fee-types`, `POST /api/fee-types`, `PATCH /api/fee-types/:id`, `DELETE /api/fee-types/:id`. Cấu hình `code`, `name`, `category` (`MANDATORY`, `VOLUNTARY`, `PARKING`, `UTILITY`), `calculationMethod` (`BY_AREA`, `FIXED`, `PER_VEHICLE`, `UTILITY_IMPORT`, `VOLUNTARY`), `unitPrice` (VND nguyên đồng), `unit`, `isActive`. Phí dịch vụ trong khung **2.500 – 16.500 đ/m²/tháng**, Phí quản lý **≥ 7.000 đ/m²/tháng**. Mọi thay đổi `unitPrice` tự động ghi `AuditLog`. |
| **FR-13** | Quản lý Đợt đóng góp Quỹ tự nguyện | `GET /api/voluntary-campaigns`, `POST /api/voluntary-campaigns`. Thao tác trực tiếp trên `FeeType` có `category = VOLUNTARY`, `calculationMethod = VOLUNTARY` (VD: Quỹ vì người nghèo, Quỹ vì biển đảo, Quỹ khuyến học, Quỹ người cao tuổi...). |

### 3.4. Phân hệ 4 — Lập Kỳ thu, Thu phí, Biên lai & Hủy phiếu (v1.0 — 10 APIs)

| Mã FR | Tên chức năng | Đặc tả quy tắc nghiệp vụ & Đầu vào/Đầu ra |
|---|---|---|
| **FR-14** | Quản lý & Phát hành Kỳ thu tháng | `GET /api/billing-periods`, `POST /api/billing-periods`, `POST /api/billing-periods/:id/generate`, `PATCH /api/billing-periods/:id/close`, `GET /api/invoices`, `GET /api/invoices/:id`. Ràng buộc duy nhất `(year, month)` và `(billingPeriodId, householdId)` chống phát hành trùng. Khi phát hành, áp dụng `IFeeCalculationStrategy` tính từng khoản mục và lưu **snapshot `feeName`, `unitPrice`** lên `InvoiceItem`. Kỳ đã `CLOSED` không cho phát hành lại hoặc sửa hóa đơn. |
| **FR-15** | Ghi nhận Thu phí & Biên lai | `POST /api/payments`, `GET /api/payments`, `GET /api/payments/:id/receipt`, `GET /api/households/:id/payment-history`. Áp dụng nguyên tắc **XOR**: thu hóa đơn bắt buộc (`invoiceId != null, feeTypeId == null`) hoặc góp quỹ tự nguyện (`feeTypeId != null, invoiceId == null`). Bọc trong `prisma.$transaction`, bắt buộc `Idempotency-Key` duy nhất (trả về kết quả cũ hoặc 409 nếu trùng), hỗ trợ nộp đủ hoặc nộp một phần, không cho nộp vượt số nợ còn lại của hóa đơn. Phát sự kiện `PAYMENT_RECORDED` để `InvoiceStatusObserver` cập nhật `UNPAID → PARTIAL → PAID` và `AuditLogObserver` ghi vết. |
| **FR-16** | Hủy phiếu thu sai sót | `POST /api/payments/:id/void`. Bắt buộc nhập `voidReason` (không rỗng), chỉ hủy phiếu đang `COMPLETED`. Trong transaction: chuyển `Payment.status = VOIDED`, gán `voidedAt`, hoàn nguyên `Invoice.paidAmount` và trạng thái hóa đơn qua sự kiện `PAYMENT_VOIDED`, ghi `AuditLog`. |

### 3.5. Phân hệ 5 — Tra cứu, Thống kê & Xuất Báo cáo (v1.0 + v2.0 — 8 APIs)

| Mã FR | Tên chức năng | Đặc tả quy tắc nghiệp vụ & Đầu vào/Đầu ra |
|---|---|---|
| **FR-17** | Dashboard Tổng quan KPI | `GET /api/stats/dashboard`. Trả về số căn hộ (trống/đang ở), tổng hộ khẩu `ACTIVE`, tổng nhân khẩu `isActive`, tổng phương tiện `isActive`, tổng phải thu, tổng đã thu (chỉ tính `Payment.status = COMPLETED`), tổng công nợ tồn, tỷ lệ hoàn thành kỳ thu gần nhất và tổng quỹ tự nguyện. |
| **FR-18** | Thống kê theo Kỳ thu & Quỹ tự nguyện | `GET /api/stats/by-period`, `GET /api/stats/voluntary`. Tổng hợp phải thu/đã thu/công nợ/tỷ lệ theo từng kỳ thu (lọc theo `year`) phục vụ biểu đồ; tổng hợp số hộ tham gia và tổng tiền theo từng quỹ `VOLUNTARY`. |
| **FR-19** | Tra cứu Công nợ đa tiêu chí | `GET /api/stats/debtors`. Lọc danh sách hộ `UNPAID` / `PARTIAL` theo `billingPeriodId`, `floor`, `status`, tìm theo mã căn hộ hoặc tên chủ hộ, kèm số tiền còn nợ từng hộ, có phân trang. |
| **FR-20** | Xuất Báo cáo Excel/CSV (Strategy Pattern) | `GET /api/reports/export/monthly`, `GET /api/reports/export/voluntary`. Sử dụng `IReportExportStrategy` (`ExcelExportStrategy` dùng `exceljs` xuất `.xlsx` và `CsvExportStrategy` xuất `.csv` chuẩn UTF-8 BOM). Riêng báo cáo quỹ tự nguyện phải bám sát biểu mẫu thực tế **Hình 1-1** (STT, Căn hộ/Chủ hộ, cột động cho từng quỹ, Tổng cộng, Ký nhận). |

### 3.6. Phân hệ 6 — Mở rộng v2.0: Phương tiện gửi xe & Thu hộ Điện–Nước–Internet (v2.0 — 10 APIs)

| Mã FR | Tên chức năng | Đặc tả quy tắc nghiệp vụ & Đầu vào/Đầu ra |
|---|---|---|
| **FR-21** | Quản lý Phương tiện gửi xe | `GET /api/vehicles`, `POST /api/vehicles`, `PATCH /api/vehicles/:id`, `DELETE /api/vehicles/:id`. Quản lý `licensePlate`, `vehicleType` (`MOTORBIKE`, `CAR`), `registeredAt`, `unregisteredAt`, `isActive`. Chống trùng `licensePlate` đang hoạt động (409). Ngừng gửi xe dùng **soft-unregister** (`isActive = false`, set `unregisteredAt`) để giữ lịch sử tính cước. |
| **FR-22** | Tính Phí gửi xe gộp Kỳ thu | `POST /api/billing-periods/:id/calculate-parking`. Sử dụng `ParkingFeeStrategy` tính phí dựa trên danh sách xe đang hoạt động của hộ với đơn giá chuẩn **70.000đ/xe máy/tháng** và **1.200.000đ/ô tô/tháng**, gộp vào `InvoiceItem` của kỳ thu. |
| **FR-23** | Import Bảng kê Thu hộ Điện–Nước–Internet | `GET /api/utilities/template`, `POST /api/utilities/import/preview`, `POST /api/utilities/import/commit`. Cho phép tải file Excel/CSV mẫu, upload và chạy **Preview kiểm tra lỗi từng dòng** (mã căn hộ hợp lệ, chỉ số mới ≥ chỉ số cũ, số tiền ≥ 0, trùng bản ghi `(billingPeriodId, apartmentId, utilityType)`), sau đó mới Commit vào `utility_bills` và phát hành khoản thu hộ qua `UtilityImportFeeStrategy`. |
| **FR-24** | Thống kê & Đối soát Thu hộ v2.0 | `GET /api/stats/v2-summary`, `GET /api/reports/export/utilities`. Thống kê số lượng xe & doanh thu gửi xe tách bạch hoàn toàn với số tiền thu hộ Điện–Nước–Internet (`IMPORTED`/`BILLED`/`PAID`); xuất bảng đối soát `.xlsx`/`.csv`. |

---

## 4. Yêu cầu Giao diện Bên ngoài (External Interface Requirements)

### 4.1. Chuẩn Giao tiếp REST API
- **Base URL:** `/api` (Local: `http://localhost:4000/api`, Production: `https://<render-domain>/api`).
- **Quy ước đặt tên trường JSON:** 100% `camelCase` khớp với các model trong Prisma.
- **Cấu trúc phản hồi thống nhất** (theo `backend/src/lib/response.js`):
  ```json
  // Thành công
  {
    "success": true,
    "data": {},
    "meta": { "total": 100, "page": 1, "limit": 20, "totalPages": 5 },
    "error": null
  }

  // Lỗi
  {
    "success": false,
    "data": null,
    "meta": null,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Dữ liệu đầu vào không hợp lệ",
      "details": {}
    }
  }
  ```
- **Mã trạng thái HTTP chuẩn:**
  - `200 OK` / `201 Created`: Xử lý thành công.
  - `400 Bad Request` (`VALIDATION_ERROR`, `INVALID_ID`, `INVALID_REFERENCE`): Sai dữ liệu đầu vào Zod hoặc định dạng UUID/FK.
  - `401 Unauthorized` (`UNAUTHORIZED`, `INVALID_TOKEN`, `ACCOUNT_DISABLED`): Chưa đăng nhập, token hết hạn hoặc tài khoản bị Soft-Disable.
  - `403 Forbidden` (`FORBIDDEN`): Vai trò RBAC không có quyền thực hiện thao tác.
  - `404 Not Found` (`NOT_FOUND`): Không tìm thấy tài nguyên hoặc đường dẫn.
  - `409 Conflict` (`DUPLICATE_ENTRY`, `CONFLICT`): Trùng khóa duy nhất (mã căn hộ, CCCD, biển số active, kỳ thu, `Idempotency-Key`) hoặc vi phạm ràng buộc trạng thái (xóa chủ hộ chưa đổi chủ).
  - `429 Too Many Requests`: Vượt giới hạn `express-rate-limit` trên `/api/auth`.

### 4.2. Giao diện Xuất File Báo cáo
- **Excel (`.xlsx`):** Content-Type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, có tiêu đề chung cư BlueMoon, định dạng số tiền VND, cột in đậm và độ rộng tự căn chỉnh bằng `exceljs`.
- **CSV (`.csv`):** Content-Type `text/csv; charset=utf-8` có tiền tố **UTF-8 BOM (`\uFEFF`)** để mở trực tiếp trên Microsoft Excel tiếng Việt không bị lỗi font dấu.

---

## 5. Mô hình Dữ liệu Hệ thống (System Data Dictionary — 15 Bảng)

Toàn bộ mô hình dữ liệu được khóa và quản lý bởi `backend/prisma/schema.prisma`:

| Nhóm | Tên bảng PostgreSQL (`@@map`) | Model Prisma | Vai trò & Ràng buộc chính |
|---|---|---|---|
| **1. Hệ thống & Auth (3)** | `users` | `User` | Tài khoản BQT (`username`, `email` unique, `role`, `status`, `passwordChangedAt`). |
| | `refresh_tokens` | `RefreshToken` | Quản lý phiên làm mới (`tokenHash` SHA-256 unique, `isRevoked`, `expiresAt`). |
| | `audit_logs` | `AuditLog` | Lưu vết kiểm toán (`actorId`, `action`, `entityType`, `entityId`, `detail` JSONB). |
| **2. Cư dân v1.0 (5)** | `apartments` | `Apartment` | Danh mục căn hộ 30 tầng (`code` unique, `floor`, `areaSqm`, `type`, `status`). |
| | `households` | `Household` | Hồ sơ hộ khẩu (`householdCode` unique, `apartmentId`, `headResidentId`, `status`). |
| | `residents` | `Resident` | Nhân khẩu (`cccd` unique nullable, `householdId`, `residencyStatus`, `isActive`). |
| | `resident_histories` | `ResidentHistory` | Lịch sử biến động (`MOVE_IN`, `MOVE_OUT`, `SPLIT`, `CHANGE_HEAD`, `recordedById`). |
| | `temporary_residences` | `TemporaryResidence` | Khai báo tạm trú/tạm vắng (`type`, `startDate`, `endDate`, `status`). |
| **3. Tài chính v1.0 (5)** | `fee_types` | `FeeType` | Danh mục khoản thu & đơn giá (`code` unique, `category`, `calculationMethod`, `unitPrice`). |
| | `billing_periods` | `BillingPeriod` | Kỳ thu tháng (`code` unique, unique `(year, month)`, `dueDate`, `status`). |
| | `invoices` | `Invoice` | Hóa đơn hộ theo kỳ (`invoiceCode` unique, unique `(billingPeriodId, householdId)`). |
| | `invoice_items` | `InvoiceItem` | Chi tiết khoản thu kèm snapshot `feeName`, `quantity`, `unitPrice`, `amount`. |
| | `payments` | `Payment` | Phiếu thu (`receiptCode`, `idempotencyKey` unique; XOR `invoiceId`/`feeTypeId`; `voidReason`). |
| **4. Mở rộng v2.0 (2)** | `vehicles` | `Vehicle` | Phương tiện gửi xe (`householdId`, `licensePlate`, `vehicleType`, `isActive`, `unregisteredAt`). |
| | `utility_bills` | `UtilityBill` | Cước thu hộ Điện–Nước–Internet (unique `(billingPeriodId, apartmentId, utilityType)`). |

---

## 6. Yêu cầu Phi chức năng (Non-Functional Requirements — NFR)

| Mã NFR | Phân loại | Yêu cầu cụ thể & Tiêu chí kiểm chứng |
|---|---|---|
| **NFR-01** | Bảo mật — Xác thực | Mật khẩu băm bằng `bcryptjs` (salt rounds ≥ 10); Dual-Token JWT lưu trong **HttpOnly, Secure** Cookie (`SameSite=None` ở production cross-domain); thu hồi phiên qua bảng `refresh_tokens`. |
| **NFR-02** | Bảo mật — Soft-Disable & RBAC | Tài khoản bị vô hiệu hóa phải bị chặn ngay ở request kế tiếp qua `verifyActiveUser`; mọi endpoint nghiệp vụ đều áp dụng `authenticate` + `requireRole(...)` ở tầng Backend đồng thời ẩn/bảo vệ route ở Frontend. |
| **NFR-03** | Bảo mật — Phòng thủ Web | Bật `helmet()`, `cors()` whitelist đúng domain (không dùng `*` khi `credentials: true`), `express-rate-limit` cho `/api/auth`, validate toàn bộ `params`/`query`/`body` bằng `Zod` và chống SQL Injection qua Prisma parameterized queries. |
| **NFR-04** | Toàn vẹn dữ liệu (ACID) | Các thao tác đa bảng (tạo hộ khẩu, tách hộ, đổi chủ hộ, tạo/xóa nhân khẩu, phát hành kỳ thu, ghi nhận thu phí, hủy phiếu thu) **bắt buộc** bọc trong `prisma.$transaction`. |
| **NFR-05** | Chống trùng lặp giao dịch | Mọi request `POST /api/payments` bắt buộc có `Idempotency-Key` duy nhất được kiểm tra ở cả ứng dụng lẫn unique index CSDL (`payments.idempotency_key`). |
| **NFR-06** | Hiệu năng phản hồi | 95% API CRUD và tra cứu phân trang phản hồi **< 500ms** (có đánh index CSDL trên các khóa lọc thường dùng); API xuất báo cáo Excel/CSV hoàn tất **< 3 giây** cho quy mô 500 hộ. |
| **NFR-07** | Khả năng bảo trì | Tuân thủ kiến trúc 4 lớp MVC + Repository, áp dụng đủ **5 Design Patterns**, chuẩn ESLint + Prettier không lỗi trên toàn codebase. |
| **NFR-08** | Khả năng kiểm thử & CI/CD | GitHub Actions CI chạy tự động trên mọi PR vào `main`: ESLint, Prettier, Jest Unit Test BE (≥ 165 ca toàn nhóm), Vitest FE (≥ 90 ca), Build FE và Jest+Supertest Integration Test trên PostgreSQL 15 container. |
| **NFR-09** | Giao diện & Responsive | Giao diện tiếng Việt thống nhất, hiển thị rõ ràng thông báo lỗi validation, hỗ trợ Responsive trên Desktop (≥ 1280px), Tablet và Mobile. |
| **NFR-10** | Triển khai & Vận hành | Triển khai live trên **Vercel (FE) + Render (BE) + Supabase (PostgreSQL)**; cung cấp endpoint `GET /api/health` kiểm tra sẵn sàng CSDL, hướng dẫn cài đặt đầy đủ trong `README.md` và `seed.js` không chứa dữ liệu cá nhân (PII) thật. |

---

## 7. Ma trận Ánh xạ Yêu cầu sang Phân hệ & Lộ trình (Requirements Overview)

| Phân hệ | Mã FR | Lộ trình | Số API | Bảng CSDL chính | Phụ trách BE / FE |
|---|---|---|---:|---|---|
| **P1 — Auth, Tài khoản & Audit** | FR-01 .. FR-04 | Sprint 1 (v1.0) | 11 | `users`, `refresh_tokens`, `audit_logs` | TV1 / TV4 |
| **P2 — Căn hộ, Hộ khẩu, Nhân khẩu, Tạm trú** | FR-05 .. FR-11 | Sprint 1 (v1.0) | 16 | `apartments`, `households`, `residents`, `resident_histories`, `temporary_residences` | TV2 / TV5 |
| **P3 — Khoản thu & Quỹ tự nguyện** | FR-12 .. FR-13 | Sprint 1 (v1.0) | 6 | `fee_types` | TV3 / TV4 |
| **P4 — Kỳ thu, Thu phí, Biên lai & Hủy phiếu** | FR-14 .. FR-16 | Sprint 1 (v1.0) | 10 | `billing_periods`, `invoices`, `invoice_items`, `payments` | TV3 / TV4 |
| **P5 — Dashboard, Thống kê & Xuất Excel/CSV** | FR-17 .. FR-20 | Sprint 1 (v1.0) | 6 *(+2 ở v2)* | Đọc tổng hợp nhóm 2 & 3 | TV2 / TV5 |
| **P6 — Phương tiện gửi xe & Thu hộ Dịch vụ** | FR-21 .. FR-24 | Sprint 2 (v2.0) | 10 *(4 TV2 + 4 TV3 + 2 Stats/Export TV2)* | `vehicles`, `utility_bills` | TV2, TV3 / TV5, TV4 |
| **Tổng cộng** | **24 nhóm FR + 10 NFR** | **v1.0 + v2.0** | **59 APIs** | **15 bảng chuẩn hóa** | **3 BE – 2 FE – 1 QA** |

---

## 8. Bổ sung Ràng buộc Kỹ thuật đã Khóa ở Bản Phát hành v2.0

Qua rà soát chéo và kiểm thử thực tế với PostgreSQL 15/17 ở cuối Sprint 2, các ràng buộc kỹ thuật sau được chuẩn hóa chính thức vào SRS:

1. **Chống trùng biển số xe đồng thời (Concurrency-safe Partial Unique Index):**
   - Bổ sung migration `vehicles_active_license_plate_unique_idx` trên `UPPER("license_plate") WHERE "is_active" = true` kết hợp ánh xạ lỗi Prisma `P2002` sang `409 DUPLICATE_LICENSE_PLATE` ở cả `POST /api/vehicles` và `PATCH /api/vehicles/:id`. Sau khi ngừng gửi (`is_active = false`), biển số cũ vẫn có thể đăng ký lại hợp lệ.
2. **Chuẩn hóa ngày lịch & múi giờ Việt Nam (`Asia/Ho_Chi_Minh`):**
   - Các tham số lọc khoảng ngày (`from`, `to` của `/api/stats/voluntary` và `/api/reports/export/voluntary`) và ngày phương tiện (`registeredAt`, `unregisteredAt`) kiểm tra chặt định dạng `YYYY-MM-DD` có thật trên lịch (từ chối `2026-02-30` và chuỗi datetime với HTTP `400`, chấp nhận `2028-02-29`).
   - Bộ lọc khoảng ngày dùng nửa khoảng `[gte 00:00Z ngày bắt đầu, lt 00:00Z ngày kế tiếp ngày kết thúc)` dùng chung qua `backend/src/lib/dateRange.js` để số liệu thống kê và file xuất báo cáo khớp tuyệt đối.
   - Khi bỏ trống `registeredAt` hoặc `unregisteredAt` lúc tạo/ngừng gửi phương tiện, hệ thống lấy ngày hiện tại theo múi giờ **`Asia/Ho_Chi_Minh`** trước khi neo về `00:00:00Z`.
3. **An toàn kết xuất Excel/CSV (`IReportExportStrategy`):**
   - `ExcelExportStrategy` tự động loại bỏ các ký tự cấm trên tên sheet (`* ? : \ / [ ]`) và giới hạn 31 ký tự; `ReportService` làm sạch tên file tải xuống khi mã kỳ thu chứa ký tự đặc biệt (VD: `12/2026` → sheet `Ky 12-2026`, file `bluemoon-12-2026.xlsx`).
   - Cột khoản thu động được định danh theo `feeTypeId` (không gộp theo `feeName`); nếu hai khoản thu trùng tên sẽ tự gắn hậu tố mã khoản thu `(FEE_CODE)`.
4. **Cấu hình Production Cloud Hardening (`render.yaml` & `corsConfig.js`):**
   - Backend bật `app.set('trust proxy', 1)` để tương thích reverse proxy của Render và cookie `HttpOnly; Secure; SameSite=None`.
   - Cấu hình CORS hỗ trợ whitelist nhiều domain qua `CORS_ORIGINS` (phân tách bằng dấu phẩy, loại bỏ `*` khi bật `credentials: true`).
   - Tách rõ `DATABASE_URL` (Supabase Transaction Pooler `:6543?pgbouncer=true&connection_limit=1`) và `DIRECT_URL` (Direct Connection `:5432` cho `prisma migrate deploy`).
