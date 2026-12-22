# Tài liệu 5 Design Patterns — Hệ thống Quản lý Chung cư BlueMoon (IT3180)

- **Đầu mục Checklist:** Mục 10 — *5 Design Patterns áp dụng thực tế trong mã nguồn*
- **Phụ trách chính:** Thành viên 3 (BE Dev 3 — Lõi Tài chính & Thu phí) phối hợp TV1, TV2, TV4
- **Tài liệu liên quan:** [ARCHITECTURE.md](./ARCHITECTURE.md) · [Class Diagram](./diagrams/class-diagram.md) · [Sequence Diagrams](./diagrams/sequence-diagrams.md) · [Database ERD](./diagrams/erd.md)

---

## Tổng quan ánh xạ 5 Design Patterns

| STT | Design Pattern | Nhóm (GoF / Kiến trúc) | Cài đặt chính trong Repo | Người phụ trách |
|---:|---|---|---|---|
| **1** | **Singleton** | Creational | `PrismaService` (`backend/src/lib/prisma.js`), `DomainEventBus` (`backend/src/events/DomainEventBus.js`) | TV1 |
| **2** | **MVC Architecture** | Architectural | Backend: `routes → validators → controllers → services → repositories` (`backend/src/`)<br>Frontend: `pages/components ↔ context/hooks ↔ services` (`frontend/src/`) | TV1–TV5 |
| **3** | **Repository** | Enterprise / Architectural | 13 cặp `I*Repository` (`backend/src/repositories/interfaces/`) & `Prisma*Repository` (`backend/src/repositories/prisma/`) | TV1, TV2, TV3 |
| **4** | **Strategy** | Behavioral | Tính phí: `IFeeCalculationStrategy` + `FeeCalculator` + 4 chiến lược (`backend/src/patterns/strategies/fee/`)<br>Xuất báo cáo: `IReportExportStrategy` *(PR #43 — TV2)* | TV3 (Tính phí), TV2 (Xuất file) |
| **5** | **Observer** | Behavioral | Subject: `DomainEventBus` + `DOMAIN_EVENTS` (`backend/src/events/eventTypes.js`)<br>Observers: `AuditLogObserver`, `InvoiceStatusObserver` (`backend/src/events/observers/`) | TV1 (Bus + Audit), TV3 (InvoiceStatus) |

---

## 1. Singleton Pattern

### Bài toán cần giải quyết
Trong tiến trình Node.js chạy Express + Prisma ORM:
- Nếu mỗi repository hoặc controller tự gọi `new PrismaClient()`, ứng dụng sẽ mở quá nhiều connection pool tới PostgreSQL (Supabase), gây cạn kiệt kết nối và chậm hệ thống.
- Tương tự, nếu các module tự khởi tạo event bus riêng, các observer đăng ký ở `app.js` sẽ không nhận được sự kiện phát ra từ `PaymentService`, `FeeTypeService`, hay `UserService`.

### Giải pháp thực tế trong mã nguồn
1. **`PrismaService`** — `backend/src/lib/prisma.js`
   - Giữ duy nhất 1 thực thể `PrismaClient` thông qua `PrismaService.getInstance()`.
   - Export sẵn `prisma` từ `getInstance()` để dùng chung trong các observer và repository mặc định.
2. **`DomainEventBus`** — `backend/src/events/DomainEventBus.js`
   - Giữ duy nhất 1 kênh phát/nhận sự kiện qua `DomainEventBus.getInstance()`.
   - Các phương thức chính: `subscribe(observer)` (tự chống đăng ký trùng class hoặc trùng instance), `getObservers()`, `clearObservers()` (phục vụ cô lập Unit Test), `publish(type, entityType, payload, options)`.

### Lợi ích & Đánh đổi
- **Lợi ích:** Tiết kiệm connection pool tới PostgreSQL; đảm bảo toàn bộ sự kiện nghiệp vụ hội tụ về đúng danh sách observer đã đăng ký tại `backend/src/app.js`.
- **Đánh đổi:** Global state cần được dọn sạch giữa các bài test (`beforeEach` / `afterEach` gọi `clearObservers()`).

---

## 2. MVC Architecture (kết hợp phân tầng RESTful 4 lớp)

### Cấu trúc phân tầng Backend (`backend/src/`)
- **Routes (`routes/*.routes.js`) & Validators (`validators/*.validator.js`):** Định tuyến URL, gắn middleware xác thực (`authenticate`, `verifyActiveUser`), phân quyền (`requireRole`) và kiểm tra dữ liệu đầu vào bằng Zod (`validateRequest`).
- **Controllers (`controllers/*.controller.js`):** Vai trò **Controller** xử lý HTTP I/O — trích xuất `req.params`, `req.query`, `req.body`, header `Idempotency-Key`, `req.user.sub`, gọi Service và trả response chuẩn `{ success, data, meta, error }` qua `sendSuccess()` (`backend/src/lib/response.js`). Không chứa truy vấn SQL/Prisma.
- **Services (`services/*.service.js`):** Chứa toàn bộ **nghiệp vụ lõi** (chống trùng kỳ thu, kiểm tra khung đơn giá, kiểm tra XOR và idempotency khi thu phí, bọc `prisma.$transaction`, phát sự kiện `DomainEventBus`).
- **Repositories (`repositories/`) & Prisma (`prisma/schema.prisma`):** Vai trò **Model / Data Access**, đóng gói truy vấn trên 15 bảng PostgreSQL 3NF.

### Cấu trúc phân tầng Frontend (`frontend/src/`)
- **View (`pages/`, `components/`):** Màn hình React và Shared UI Kit (`DataTable`, `Modal`, `FormField`, `StatusBadge`, `Toast`).
- **Controller / State (`context/AuthContext.jsx`, `hooks/`):** Quản lý phiên đăng nhập, `usePaymentSubmission.js` (chống double-submit với `Idempotency-Key`), `usePagedList.ts`.
- **Model / API Client (`services/`):** `apiClient.js`, `residentService.js`, `financeService.ts`, `statsService.js`, `v2Service.js`.

### Lợi ích
- Tách biệt rạch ròi trách nhiệm: thay đổi định dạng HTTP hoặc UI không ảnh hưởng nghiệp vụ trong Service; thay đổi ORM không làm xáo trộn Controller.
- Toàn bộ `create*Controller(service)` và `create*Routes(deps)` đều là factory hỗ trợ Dependency Injection (DI), giúp test nhanh bằng Supertest mà không cần khởi động DB thật.

---

## 3. Repository Pattern

### Bài toán cần giải quyết
Nếu Service gọi trực tiếp `prisma.invoice.create(...)`, `prisma.payment.findUnique(...)`, việc viết **Jest Unit Test** cho logic tài chính phức tạp sẽ phải phụ thuộc PostgreSQL thật hoặc mock object Prisma lồng sâu khó bảo trì.

### Giải pháp thực tế trong mã nguồn
Dự án áp dụng **Abstract Base Class (Interface mô phỏng trong JS)** kết hợp **Concrete Prisma Implementation** cho **13 cặp Repository**:

| Interface (`backend/src/repositories/interfaces/`) | Prisma Implementation (`backend/src/repositories/prisma/`) | Phân hệ / Bảng DB |
|---|---|---|
| `IUserRepository` | `PrismaUserRepository` | TV1 — `users` |
| `IRefreshTokenRepository` | `PrismaRefreshTokenRepository` | TV1 — `refresh_tokens` |
| `IAuditLogRepository` | `PrismaAuditLogRepository` | TV1 — `audit_logs` |
| `IApartmentRepository` | `PrismaApartmentRepository` | TV2 — `apartments` |
| `IHouseholdRepository` | `PrismaHouseholdRepository` | TV2 — `households` |
| `IResidentRepository` | `PrismaResidentRepository` | TV2 — `residents`, `resident_histories` |
| `ITemporaryResidenceRepository` | `PrismaTemporaryResidenceRepository` | TV2 — `temporary_residences` |
| `IStatsRepository` | `PrismaStatsRepository` | TV2 — Tổng hợp KPI/công nợ |
| `IFeeRepository` | `PrismaFeeRepository` | **TV3** — `fee_types` |
| `IBillingPeriodRepository` | `PrismaBillingPeriodRepository` | **TV3** — `billing_periods` |
| `IInvoiceRepository` | `PrismaInvoiceRepository` | **TV3** — `invoices`, `invoice_items` |
| `IPaymentRepository` | `PrismaPaymentRepository` | **TV3** — `payments` |
| `IUtilityBillRepository` | `PrismaUtilityBillRepository` | **TV3** — `utility_bills` |

Mọi Concrete Repository nhận `prismaClient = PrismaService.getInstance()` qua constructor và mọi Service nhận repository qua constructor DI (ví dụ `new PaymentService({ paymentRepository, invoiceRepository, feeRepository, householdRepository })`).

### Ví dụ thực tế về Transaction trong Repository
- `PrismaInvoiceRepository.createInvoicesWithItemsTransaction(invoicePayloads)`: tạo hàng loạt hóa đơn + snapshot `InvoiceItem` nguyên tử.
- `PrismaInvoiceRepository.upsertInvoiceItemsByCategoryTransaction(billingPeriod, entries, 'PARKING')`: tính lại dòng `PARKING`, cập nhật `totalAmount` & `status` (chặn `INVOICE_TOTAL_BELOW_PAID`).
- `PrismaPaymentRepository.runInTransaction(callback)`: chia sẻ `tx` giữa `PaymentService` và `InvoiceStatusObserver`.
- `PrismaUtilityBillRepository.commitUtilityBillsTransaction(billingPeriod, records, feeTypesByCode)`: ghi `utility_bills` (`BILLED` / `IMPORTED`) và gộp `InvoiceItem` snapshot vào hóa đơn hộ tương ứng.

---

## 4. Strategy Pattern

### 4.1. Strategy tính phí (`backend/src/patterns/strategies/fee/`) — Đã hoàn thiện 100% trên `main` (TV3)

- **Interface:** `IFeeCalculationStrategy` (`IFeeCalculationStrategy.js`) định nghĩa `calculate(context)` và `getMethod()`.
- **Context:** `FeeCalculator` (`FeeCalculator.js`) hỗ trợ gán trực tiếp qua `setStrategy()` / `calculate()` hoặc đăng ký và điều phối theo `FeeCalculationMethod` qua `registerStrategy(method, strategy)` / `calculateByMethod(method, context)`.
- **Factory:** `createDefaultFeeCalculator()` (`index.js`) đăng ký đủ 4 Concrete Strategies:

| Concrete Strategy | `getMethod()` | Quy tắc nghiệp vụ chính |
|---|---|---|
| `AreaBasedFeeStrategy` | `'BY_AREA'` | Nhân diện tích căn hộ (`areaSqm` / `apartmentAreaM2`) với `unitPrice`, làm tròn VND nguyên đồng; hỗ trợ validate khung giá `SERVICE_FEE` (`2.500–16.500 đ/m²`) và `MANAGEMENT_FEE` (`>= 7.000 đ/m²`). |
| `VoluntaryFeeStrategy` | `'VOLUNTARY'` | Đóng góp tự nguyện theo đợt: làm tròn nguyên đồng, mặc định bắt buộc `> 0 VND` (cho phép `0` khi bật `allowZero`). |
| `ParkingFeeStrategy` | `'PER_VEHICLE'` | Phí gửi xe v2.0: mặc định `70.000đ/xe máy/tháng` và `1.200.000đ/ô tô/tháng`; lọc xe theo `registeredAt`/`unregisteredAt` (ngày ngừng gửi) và hỗ trợ tùy chọn tính `proRata` theo ngày thực tế. |
| `UtilityImportFeeStrategy` | `'UTILITY_IMPORT'` | Thu hộ v2.0 (`ELECTRICITY`, `WATER`, `INTERNET`): kiểm tra `newIndex >= oldIndex` (nếu có) và `amount >= 0`, làm tròn VND nguyên đồng. |

### 4.2. Strategy xuất báo cáo (TV2)
- `IReportExportStrategy` (`ExcelExportStrategy` dùng `exceljs` xuất `.xlsx`, `CsvExportStrategy` xuất `.csv` chuẩn UTF-8 BOM) phụ trách phần xuất sổ thu phí tháng, sổ quỹ tự nguyện mẫu Hình 1-1 và đối soát thu hộ *(đang mở ở PR #43)*.

### Lợi ích
- Tuân thủ **Open/Closed Principle (OCP):** khi bổ sung loại phí mới (ví dụ phí bảo trì theo phần trăm hoặc phí gửi xe đạp điện), chỉ cần thêm 1 class kế thừa `IFeeCalculationStrategy` và đăng ký vào `createDefaultFeeCalculator()` mà không phải sửa `BillingPeriodService` hay `PaymentService`.

---

## 5. Observer Pattern

### Thành phần thực tế (`backend/src/events/`)
- **Subject:** `DomainEventBus` (Singleton) phát 10 sự kiện chuẩn hóa trong `DOMAIN_EVENTS` (`eventTypes.js`):
  - Nhóm Tài khoản & Bảo mật (TV1): `ACCOUNT_CREATED`, `ACCOUNT_ROLE_UPDATED`, `ACCOUNT_STATUS_CHANGED`, `PASSWORD_CHANGED`
  - Nhóm Cư dân & Hộ khẩu (TV2): `RESIDENCY_CHANGED`, `HOUSEHOLD_SPLIT`
  - Nhóm Tài chính & Thu phí (TV3): `FEE_PRICE_UPDATED`, `BILLING_PERIOD_PUBLISHED`, `PAYMENT_RECORDED`, `PAYMENT_VOIDED`
- **Đăng ký tại startup (`backend/src/app.js`):**
  ```js
  const eventBus = DomainEventBus.getInstance();
  eventBus.subscribe(new AuditLogObserver());
  eventBus.subscribe(new InvoiceStatusObserver());
  ```
- **2 Concrete Observers:**
  1. **`AuditLogObserver`** (`observers/AuditLogObserver.js` — TV1):
     - `supports()` trả về `true` cho mọi sự kiện.
     - Tự động ghi nhật ký vào bảng `audit_logs` (`actorId`, `action`, `entityType`, `entityId`, `detail`).
  2. **`InvoiceStatusObserver`** (`observers/InvoiceStatusObserver.js` — TV3):
     - `supports(eventType)` chỉ trả về `true` cho `PAYMENT_RECORDED` và `PAYMENT_VOIDED`.
     - Bỏ qua các giao dịch đóng góp tự nguyện (`invoiceId == null` theo nguyên tắc XOR).
     - Tính lại `paidAmount` và trạng thái hóa đơn qua `InvoiceStatusObserver.resolveStatus(totalAmount, paidAmount)` (`UNPAID ↔ PARTIAL ↔ PAID`); chặn nộp vượt (`409 OVERPAYMENT`).
     - Hỗ trợ nhận Prisma transaction client `tx` được `PaymentService` gắn ở dạng **non-enumerable** trên `event.payload` (`Object.defineProperty(..., { enumerable: false })`) để vừa cập nhật hóa đơn trong **cùng ACID transaction** vừa giữ JSON `detail` sạch sẽ khi `AuditLogObserver` lưu `audit_logs`.

### Lợi ích
- Giảm kết dính (Loose Coupling) giữa `PaymentService` với logic lưu vết kiểm toán và cập nhật trạng thái hóa đơn.
- Dễ dàng mở rộng thêm Observer mới (ví dụ gửi email biên lai hoặc thông báo đẩy cho cư dân) mà không sửa luồng thu tiền lõi.

---

## Tổng kết kiểm chứng chất lượng (Unit Tests cho Patterns)
- `backend/tests/unit/events/DomainEventBus.test.js` & `AuditLogObserver.test.js` (Singleton + Observer ghi log)
- `backend/tests/unit/events/invoiceStatusObserver.test.js` (Chuyển trạng thái `UNPAID ↔ PARTIAL ↔ PAID`, rollback & overpayment guard)
- `backend/tests/unit/patterns/feeStrategies.test.js` & `v2FeeStrategies.test.js` (Đủ 4 Concrete Fee Strategies + `FeeCalculator`)
- `backend/tests/unit/billing/*.test.js` (Repositories, Services, Controllers, Validators, Routes, Edge Cases)
