# BlueMoon Apartment Management System — Database ERD v2 (Final)

- **Phiên bản:** `v2.0 Final` (Code Freeze — Đầy đủ 15 bảng chuẩn 3NF: 13 bảng v1.0 + 2 bảng mở rộng v2.0 kích hoạt ở Sprint 2)
- **Hệ quản trị CSDL:** PostgreSQL + Prisma ORM (`backend/prisma/schema.prisma`)
- **Migrations:** `20261215105454_init` (baseline) · `20261222120000_unique_active_vehicle_license_plate` (partial unique biển số xe đang gửi) · `20261223094357_tune_composite_indexes` (tối ưu composite index truy vấn nóng)
- **Dữ liệu mẫu & Reset DB:** `backend/prisma/seed.js` (Seed v2 kỳ thu `2026-10`) & `backend/prisma/resetSeed.js` (`npm --prefix backend run prisma:reset-seed`)

![BlueMoon Database ERD v2](./erd-v2.png)

> Lưu ý: Phiên bản baseline Tuần 1 được lưu tại [`./erd-v1.png`](./erd-v1.png) để đối chiếu lịch sử thiết kế.

## 1. Sơ đồ quan hệ thực thể (Mermaid `erDiagram`)

```mermaid
erDiagram
    %% =========================================================================
    %% NHOM 1: HE THONG, DUAL-TOKEN AUTH & AUDIT LOG (3 BANG)
    %% =========================================================================
    users {
        uuid id PK
        varchar50 username UK
        varchar255 email UK
        varchar255 password_hash
        varchar120 full_name
        varchar20 phone
        UserRole role
        UserStatus status
        timestamp password_changed_at
        timestamp created_at
        timestamp updated_at
    }

    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar64 token_hash UK
        boolean is_revoked
        timestamp expires_at
        timestamp created_at
    }

    audit_logs {
        uuid id PK
        uuid actor_id FK
        varchar80 action
        varchar50 entity_type
        varchar64 entity_id
        jsonb detail
        timestamp created_at
    }

    %% =========================================================================
    %% NHOM 2: CAN HO, HO KHAU & NHAN KHAU v1.0 (5 BANG)
    %% =========================================================================
    apartments {
        uuid id PK
        varchar20 code UK
        int floor
        double area_sqm
        ApartmentType type
        ApartmentStatus status
        timestamp created_at
        timestamp updated_at
    }

    households {
        uuid id PK
        varchar30 household_code UK
        uuid apartment_id FK
        uuid head_resident_id FK
        HouseholdStatus status
        date move_in_date
        date move_out_date
        timestamp created_at
        timestamp updated_at
    }

    residents {
        uuid id PK
        uuid household_id FK
        varchar120 full_name
        varchar12 cccd UK
        date date_of_birth
        varchar10 gender
        varchar20 phone
        varchar50 relationship_to_head
        ResidencyStatus residency_status
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    resident_histories {
        uuid id PK
        uuid resident_id FK
        uuid household_id FK
        varchar40 change_type
        date change_date
        text note
        uuid recorded_by_id FK
        timestamp created_at
    }

    temporary_residences {
        uuid id PK
        uuid resident_id FK
        TemporaryResidenceType type
        date start_date
        date end_date
        varchar255 address
        text reason
        varchar20 status
        timestamp created_at
        timestamp updated_at
    }

    %% =========================================================================
    %% NHOM 3: KHOAN THU, KY THU, HOA DON & THU PHI v1.0 (5 BANG)
    %% =========================================================================
    fee_types {
        uuid id PK
        varchar50 code UK
        varchar150 name
        FeeCategory category
        FeeCalculationMethod calculation_method
        int unit_price
        varchar40 unit
        boolean is_active
        text description
        timestamp created_at
        timestamp updated_at
    }

    billing_periods {
        uuid id PK
        varchar20 code UK
        varchar120 name
        int year
        int month
        date due_date
        BillingPeriodStatus status
        timestamp created_at
        timestamp updated_at
    }

    invoices {
        uuid id PK
        varchar40 invoice_code UK
        uuid billing_period_id FK
        uuid household_id FK
        int total_amount
        int paid_amount
        InvoiceStatus status
        date due_date
        timestamp created_at
        timestamp updated_at
    }

    invoice_items {
        uuid id PK
        uuid invoice_id FK
        uuid fee_type_id FK
        varchar150 fee_name
        double quantity
        int unit_price
        int amount
        text note
    }

    payments {
        uuid id PK
        varchar40 receipt_code UK
        varchar100 idempotency_key UK
        uuid household_id FK
        uuid invoice_id FK
        uuid fee_type_id FK
        varchar120 payer_name
        int amount
        PaymentMethod method
        timestamp payment_date
        PaymentStatus status
        text void_reason
        timestamp voided_at
        uuid collected_by_id FK
        timestamp created_at
        timestamp updated_at
    }

    %% =========================================================================
    %% NHOM 4: MO RONG v2.0 - PHUONG TIEN & THU HO (2 BANG)
    %% =========================================================================
    vehicles {
        uuid id PK
        uuid household_id FK
        varchar20 license_plate
        VehicleType vehicle_type
        boolean is_active
        date registered_at
        date unregistered_at
        timestamp created_at
        timestamp updated_at
    }

    utility_bills {
        uuid id PK
        uuid billing_period_id FK
        uuid apartment_id FK
        UtilityType utility_type
        double old_index
        double new_index
        int amount
        varchar20 status
        timestamp created_at
        timestamp updated_at
    }

    %% =========================================================================
    %% QUAN HE KHOA NGOAI (FOREIGN KEYS)
    %% =========================================================================
    users ||--o{ refresh_tokens : "has (Cascade)"
    users |o--o{ audit_logs : "actor (SetNull)"
    users |o--o{ resident_histories : "recorded_by (SetNull)"
    users ||--o{ payments : "collected_by (Restrict)"

    apartments ||--o{ households : "contains (Restrict)"
    apartments ||--o{ utility_bills : "billed_for (Restrict)"

    households ||--o{ residents : "members (Restrict)"
    residents |o--o{ households : "head_resident (SetNull)"
    households ||--o{ resident_histories : "history (Restrict)"
    households ||--o{ invoices : "billed (Restrict)"
    households ||--o{ payments : "pays (Restrict)"
    households ||--o{ vehicles : "owns (Restrict)"

    residents ||--o{ resident_histories : "history (Restrict)"
    residents ||--o{ temporary_residences : "declares (Restrict)"

    billing_periods ||--o{ invoices : "generates (Restrict)"
    billing_periods ||--o{ utility_bills : "period_bills (Restrict)"

    invoices ||--o{ invoice_items : "lines (Cascade)"
    invoices |o--o{ payments : "settles (Restrict)"

    fee_types ||--o{ invoice_items : "referenced_by (Restrict)"
    fee_types |o--o{ payments : "voluntary_fund (Restrict)"
```

## 2. Phân nhóm 15 bảng chuẩn 3NF

| Nhóm | Phạm vi | Số bảng | Danh sách bảng (Prisma / PostgreSQL) |
| :--- | :---: | :---: | :--- |
| **1. Hệ thống & Xác thực** | v1.0 | 3 | `User` (`users`), `RefreshToken` (`refresh_tokens`), `AuditLog` (`audit_logs`) |
| **2. Căn hộ, Hộ khẩu & Nhân khẩu** | v1.0 | 5 | `Apartment` (`apartments`), `Household` (`households`), `Resident` (`residents`), `ResidentHistory` (`resident_histories`), `TemporaryResidence` (`temporary_residences`) |
| **3. Tài chính, Hóa đơn & Thu phí** | v1.0 | 5 | `FeeType` (`fee_types`), `BillingPeriod` (`billing_periods`), `Invoice` (`invoices`), `InvoiceItem` (`invoice_items`), `Payment` (`payments`) |
| **4. Mở rộng Phương tiện & Thu hộ** | v2.0 | 2 | `Vehicle` (`vehicles`), `UtilityBill` (`utility_bills`) |
| **Tổng cộng** | **v1 + v2** | **15** | **15 bảng + 15 enums** |

## 3. Danh mục 15 PostgreSQL Enums

| Nhóm | Enum | Giá trị |
| :--- | :--- | :--- |
| **Auth / User** | `UserRole` | `ADMIN`, `ACCOUNTANT`, `STAFF` |
| **Auth / User** | `UserStatus` | `ACTIVE`, `DISABLED` |
| **Cư dân v1** | `ApartmentType` | `KIOSK`, `PODIUM`, `RESIDENTIAL`, `PENTHOUSE` |
| **Cư dân v1** | `ApartmentStatus` | `VACANT`, `OCCUPIED` |
| **Cư dân v1** | `HouseholdStatus` | `ACTIVE`, `MOVED_OUT` |
| **Cư dân v1** | `ResidencyStatus` | `PERMANENT`, `TEMPORARY_RESIDENT`, `TEMPORARY_ABSENT`, `MOVED_OUT` |
| **Cư dân v1** | `TemporaryResidenceType` | `TEMPORARY_RESIDENCE`, `TEMPORARY_ABSENCE` |
| **Tài chính v1** | `FeeCategory` | `MANDATORY`, `VOLUNTARY`, `PARKING`, `UTILITY` |
| **Tài chính v1** | `FeeCalculationMethod` | `BY_AREA`, `FIXED`, `PER_VEHICLE`, `UTILITY_IMPORT`, `VOLUNTARY` |
| **Tài chính v1** | `BillingPeriodStatus` | `OPEN`, `CLOSED` |
| **Tài chính v1** | `InvoiceStatus` | `UNPAID`, `PARTIAL`, `PAID` |
| **Tài chính v1** | `PaymentMethod` | `CASH`, `BANK_TRANSFER` |
| **Tài chính v1** | `PaymentStatus` | `COMPLETED`, `VOIDED` |
| **Mở rộng v2** | `VehicleType` | `MOTORBIKE`, `CAR` |
| **Mở rộng v2** | `UtilityType` | `ELECTRICITY`, `WATER`, `INTERNET` |

## 4. Bất biến thiết kế & Bảo mật 3NF

1. **Dual-Token Auth & Soft-Disable:**
   - `refresh_tokens.token_hash` lưu băm SHA-256 (64 ký tự hex), tuyệt đối không lưu plain token; hỗ trợ thu hồi từng phiên (`is_revoked`) hoặc toàn bộ phiên của người dùng.
   - Tài khoản BQT không bị xóa cứng; khi `ADMIN` vô hiệu hóa sẽ chuyển `users.status = DISABLED`, thu hồi toàn bộ `refresh_tokens` và cập nhật kiểm tra ở middleware `verifyActiveUser` (cùng `password_changed_at`).
2. **Gộp đơn giá & quỹ tự nguyện vào `fee_types` + Snapshot trên `invoice_items`:**
   - Đơn giá (`unit_price`, `unit`) cấu hình trực tiếp trên `fee_types`, mọi thay đổi đơn giá được ghi vết tự động vào `audit_logs`.
   - Khi sinh hóa đơn, `invoice_items` lưu snapshot `fee_name` và `unit_price` tại thời điểm lập nên các hóa đơn cũ không bị sai lệch khi đổi đơn giá.
   - Các chiến dịch đóng góp tự nguyện là bản ghi `fee_types` có `category = VOLUNTARY`.
3. **Ràng buộc XOR trên `payments` & Idempotency:**
   - Phiếu thu gắn `invoice_id` (thu hóa đơn tháng) **HOẶC** `fee_type_id` (đóng góp quỹ tự nguyện `VOLUNTARY`), tránh trùng lặp giao dịch nhờ `idempotency_key` (`UNIQUE`) và hỗ trợ hủy phiếu mềm (`status = VOIDED`, `void_reason`, `voided_at`).
4. **Khóa sớm 2 bảng v2.0 (`vehicles`, `utility_bills`):**
   - Tích hợp sẵn vào baseline migration `20261215105454_init` từ Tuần 1 để TV2 và TV3 phát triển song song mà không gặp breaking change schema ở Sprint 2.

## 5. Rà soát đồng bộ DB Production, Ràng buộc Khóa ngoại & Ma trận Index (PR #10)

- **Kết quả kiểm tra đồng bộ (`npx prisma validate` & `npx prisma migrate status`):** Toàn bộ 15 bảng, 15 enums và 20 quan hệ khóa ngoại trong `backend/prisma/schema.prisma` khớp hoàn toàn với chuỗi migrations production (`20261215105454_init`, `20261222120000_unique_active_vehicle_license_plate`, `20261223094357_tune_composite_indexes`), không phát sinh drift.
- **Chính sách toàn vẹn khóa ngoại (`onDelete`):**
  - `Cascade`: Chỉ áp dụng cho bảng phụ thuộc vòng đời trực tiếp (`refresh_tokens.user_id`, `invoice_items.invoice_id`).
  - `SetNull`: Áp dụng cho liên kết lịch sử/tham chiếu tùy chọn (`audit_logs.actor_id`, `households.head_resident_id`, `resident_histories.recorded_by_id`).
  - `Restrict`: Áp dụng cho toàn bộ 15 khóa ngoại nghiệp vụ cốt lõi (căn hộ, hộ khẩu, nhân khẩu, kỳ thu, hóa đơn, phiếu thu, phương tiện, thu hộ) nhằm ngăn xóa cứng làm mất dấu vết tài chính và cư trú.

| Bảng | Truy vấn nóng Production | Index đang áp dụng |
| :--- | :--- | :--- |
| `users` | Đăng nhập, lọc danh sách BQT theo vai trò & trạng thái | `username` (`UNIQUE`), `email` (`UNIQUE`), `@@index([role, status])` |
| `refresh_tokens` | Xác minh hash khi refresh, thu hồi phiên của user | `token_hash` (`UNIQUE`), `@@index([userId, isRevoked])`, `@@index([expiresAt])` |
| `audit_logs` | `GET /api/audit-logs` lọc `actorId`, `action`, `entityType`, sắp xếp `createdAt DESC` | `@@index([actorId, createdAt])`, `@@index([entityType, entityId])`, `@@index([action, createdAt])`, `@@index([createdAt])` |
| `apartments` | Lọc căn hộ theo tầng & trạng thái trống/đang ở | `code` (`UNIQUE`), `@@index([floor, status])` |
| `households` | Tra cứu hộ khẩu theo căn hộ, trạng thái & phân trang | `household_code` (`UNIQUE`), `@@index([apartmentId, status])`, `@@index([headResidentId])`, `@@index([status, createdAt])` |
| `residents` | Tìm kiếm theo tên, lọc nhân khẩu đang ở, xuất biểu mẫu công an | `cccd` (`UNIQUE`), `@@index([householdId, isActive])`, `@@index([isActive, residencyStatus])`, `@@index([fullName])` |
| `resident_histories` | Tra cứu lịch sử biến động theo nhân khẩu, hộ khẩu & thời gian | `@@index([residentId, changeDate])`, `@@index([householdId, changeDate])`, `@@index([changeDate])`, `@@index([recordedById])` |
| `temporary_residences` | Lọc hồ sơ tạm trú/tạm vắng theo trạng thái & ngày hết hạn | `@@index([residentId, status])`, `@@index([type, status])`, `@@index([status, endDate])` |
| `fee_types` | Lọc khoản thu đang hiệu lực theo `category` (`MANDATORY`, `VOLUNTARY`...) | `code` (`UNIQUE`), `@@index([category, isActive])` |
| `billing_periods` | Khóa duy nhất tháng/năm, lọc kỳ thu đang mở theo hạn nộp | `code` (`UNIQUE`), `@@unique([year, month])`, `@@index([status, dueDate])` |
| `invoices` | Tra cứu công nợ theo kỳ thu/hộ & hóa đơn quá hạn | `invoice_code` (`UNIQUE`), `@@unique([billingPeriodId, householdId])`, `@@index([householdId, status])`, `@@index([billingPeriodId, status])`, `@@index([status, dueDate])` |
| `invoice_items` | Chi tiết dòng phí theo hóa đơn & khoản thu | `@@index([invoiceId])`, `@@index([feeTypeId])` |
| `payments` | Chống thu trùng `idempotencyKey`, báo cáo thu theo quỹ/trạng thái/ngày | `receipt_code` (`UNIQUE`), `idempotency_key` (`UNIQUE`), `@@index([householdId, paymentDate])`, `@@index([invoiceId])`, `@@index([feeTypeId, status, paymentDate])`, `@@index([status, paymentDate])`, `@@index([collectedById])` |
| `vehicles` | Đếm xe đang gửi theo hộ/loại xe, chống trùng biển số đang gửi | `@@index([householdId, isActive])`, `@@index([isActive, vehicleType])`, `@@index([licensePlate])`, Partial Unique `UPPER(license_plate) WHERE is_active = true` |
| `utility_bills` | Ngăn trùng chỉ số theo căn hộ & kỳ thu, lọc theo trạng thái import/billed | `@@unique([billingPeriodId, apartmentId, utilityType])`, `@@index([billingPeriodId, utilityType])`, `@@index([billingPeriodId, status])`, `@@index([apartmentId])` |

## 6. Chi tiết Mở rộng v2.0 (`vehicles`, `utility_bills`) & Dữ liệu mẫu Seed v2

### 6.1. Quan hệ và vòng đời nghiệp vụ v2.0

1. **Quản lý phương tiện gửi xe (`vehicles`):**
   - Liên kết `N-1` tới `households` (`onDelete: Restrict`) để phục vụ tính phí gửi xe theo phương thức `PER_VEHICLE` (`PARKING_MOTORBIKE`, `PARKING_CAR`).
   - Hỗ trợ ngừng gửi xe mềm qua cờ `is_active = false` và ngày ngừng `unregistered_at`, bảo toàn lịch sử đối soát các kỳ thu trước.
2. **Thu hộ Điện – Nước – Internet (`utility_bills`):**
   - Liên kết `N-1` tới `billing_periods` (`onDelete: Restrict`) và `apartments` (`onDelete: Restrict`), khóa duy nhất bộ ba `(billing_period_id, apartment_id, utility_type)` để đảm bảo mỗi căn hộ chỉ có tối đa 1 bản ghi cho mỗi loại dịch vụ trong một kỳ thu.
   - Vòng đời trạng thái `IMPORTED → BILLED → PAID`: dữ liệu chỉ số `old_index`, `new_index` và thành tiền `amount` được import ở trạng thái `IMPORTED`, chuyển sang `BILLED` khi ghép vào `invoice_items` (gắn với `FeeType` có `calculation_method = UTILITY_IMPORT`), và chuyển `PAID` khi hóa đơn tương ứng được thanh toán đủ.

### 6.2. Bộ dữ liệu mẫu Seed v2 (`seed.js`) & Thứ tự Reset an toàn (`resetSeed.js`)

- **Seed v2 idempotent (`npm --prefix backend run prisma:seed`):**
  - **Hệ thống & Cư dân:** 3 tài khoản RBAC (`admin`, `accountant`, `staff`), 4 căn hộ (`K101`, `601`, `602`, `P3001`), 3 hộ khẩu đang cư trú (`HK-K101`, `HK-601`, `HK-P3001`), 4 nhân khẩu mẫu (không chứa PII thật).
  - **Danh mục khoản thu (8 `FeeType`):** 5 khoản v1.0 (`SERVICE_FEE`, `MANAGEMENT_FEE`, `PARKING_MOTORBIKE`, `PARKING_CAR`, `VOLUNTARY_POOR_FUND`) + 3 khoản thu hộ v2.0 (`UTILITY_ELECTRICITY`, `UTILITY_WATER`, `UTILITY_INTERNET`).
  - **Mở rộng v2.0 & Hóa đơn:** 5 phương tiện (`MOTORBIKE`, `CAR`, gồm 1 xe đã ngừng gửi `isActive = false`), kỳ thu `2026-10`, 9 bản ghi `UtilityBill` phủ đủ 3 trạng thái (`PAID`, `BILLED`, `IMPORTED`), 3 hóa đơn (`PAID`, `PARTIAL`, `UNPAID`) kèm 15 `InvoiceItem` snapshot và 3 phiếu thu `Payment` (gồm 1 phiếu đóng góp quỹ `VOLUNTARY`).
- **Reset sạch DB (`npm --prefix backend run prisma:reset-seed`):**
  - Chặn chạy trên `NODE_ENV=production` (trừ khi bật `ALLOW_PRODUCTION_RESET=true`).
  - Xóa toàn bộ 15 bảng trong một `prisma.$transaction` theo thứ tự tôn trọng ràng buộc `onDelete: Restrict`:
    `payments` → `invoice_items` → `invoices` → `utility_bills` → `billing_periods` → `fee_types` → `vehicles` → `temporary_residences` → `resident_histories` → gỡ `households.head_resident_id = null` → `residents` → `households` → `apartments` → `audit_logs` → `refresh_tokens` → `users`, sau đó tự động gọi lại `seedDatabase(prisma)`.
