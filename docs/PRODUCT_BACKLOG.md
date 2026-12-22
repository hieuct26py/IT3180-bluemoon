# PRODUCT BACKLOG — HỆ THỐNG QUẢN LÝ CHUNG CƯ & THU PHÍ BLUEMOON

| Thuộc tính | Thông tin |
|---|---|
| **Tên dự án** | BlueMoon Apartment Management System (IT3180 – NMCNPM) |
| **Người chủ trì (Owner)** | **TV5** — Frontend Dev 2 (Cư dân, Thống kê & v2 UI) |
| **Phối hợp** | **TV2** (BE/DB & SRS), **TV6** (QA Automation & PM) |
| **Phạm vi** | **24 PBI** (16 PBI Sprint 1 – v1.0 & 8 PBI Sprint 2 – v2.0) + NFR |
| **Tài liệu tham chiếu** | `docs/PRODUCT_VISION.md`, `docs/SRS.md`, `docs/diagrams/erd.md` |

---

## 1. Quy ước Độ ưu tiên & Ước lượng

- **Mức ưu tiên (MoSCoW):**
  - `Must Have`: Bắt buộc hoàn thành trong release tương ứng để hệ thống vận hành đúng nghiệp vụ cốt lõi.
  - `Should Have`: Quan trọng cho trải nghiệm quản trị và đối soát, hoàn thành trong cùng Sprint sau nhóm lõi.
- **Tỷ trọng Story Points:** Quy ước theo thang Fibonacci (`2, 3, 5, 8, 13`) phản ánh độ phức tạp giao diện, API, transaction và kiểm thử tự động.
- **Định nghĩa Hoàn thành (Definition of Done — DoD):**
  1. Đáp ứng 100% Acceptance Criteria (AC) của PBI và ma trận phân quyền RBAC trong `docs/SRS.md`.
  2. Khớp hợp đồng API `docs/api/openapi.yaml` (JSON `camelCase`, cấu trúc `{ success, data, meta, error }`).
  3. Có Unit Test (BE Jest / FE Vitest) và Integration Test (Supertest) pass 100% trên GitHub Actions CI.
  4. Không còn lỗi ESLint/Prettier và đã được review chéo theo ranh giới BE/FE.

---

## 2. Tổng hợp 6 Epics, Trạng thái & Lộ trình Phát hành

| Epic ID | Tên Epic | Phân hệ SRS | Số PBI | Phiên bản | Sprint | Trạng thái hiện tại |
|---|---|---|---:|---|---|---|
| **EP-01** | Xác thực Dual-Token, Tài khoản BQT & Kiểm toán | P1 (FR-01 .. FR-04) | 4 | v1.0 | Sprint 1 | **Done** (`PBI-01`–`04` đã merge `main`) |
| **EP-02** | Quản lý Căn hộ, Hộ khẩu, Nhân khẩu & Tạm trú/Tạm vắng | P2 (FR-05 .. FR-11) | 5 | v1.0 | Sprint 1 | **Done** (`PBI-05`–`09` đã merge `main`) |
| **EP-03** | Danh mục Khoản thu, Định mức & Quỹ tự nguyện | P3 (FR-12 .. FR-13) | 2 | v1.0 | Sprint 1 | **BE Done / FE In Review** (PR `#53`, `#56`) |
| **EP-04** | Lập Kỳ thu, Thu phí ACID, Biên lai & Hủy phiếu | P4 (FR-14 .. FR-16) | 3 | v1.0 | Sprint 1 | **BE Done / FE In Review** (PR `#54`, `#57`, `#59`) |
| **EP-05** | Dashboard KPI, Tra cứu công nợ & Xuất Báo cáo Excel/CSV | P5 (FR-17 .. FR-20) | 3 *(2 ở v1, 1 mở rộng v2)* | v1.0 & v2.0 | Sprint 1–2 | **FE Done / BE Export In Review** (PR `#36`, `#38`, `#47`, `#50`, `#43`) |
| **EP-06** | Mở rộng v2.0: Phương tiện gửi xe & Thu hộ Điện–Nước–Internet | P6 (FR-21 .. FR-24) + NFR | 7 | v2.0 | Sprint 2 | **In Progress / In Review** (`PBI-17`–`21` xong FE, `PBI-22`–`24` đang hoàn tất) |

### Bảng Theo dõi Trạng thái Chi tiết 24 PBI (Sync cuối Sprint 2)

| PBI | Tên hạng mục | Trạng thái Backend | Trạng thái Frontend | Tài liệu / Kiểm thử | Trạng thái chung |
|---|---|---|---|---|---|
| `PBI-01` | Đăng nhập, Đăng xuất & Dual-Token | Done (PR `#8`, `#11`) | Done (PR `#24`, `#48`) | Unit + IT (PR `#41`) | **Done** |
| `PBI-02` | Hồ sơ cá nhân & Đổi mật khẩu | Done (PR `#12`) | Done (PR `#48`) | Unit + IT (PR `#41`) | **Done** |
| `PBI-03` | Quản lý Tài khoản BQT & Soft-Disable | Done (PR `#12`) | Done (PR `#49`) | Unit + IT (PR `#41`) | **Done** |
| `PBI-04` | Tra cứu Nhật ký kiểm toán (`AuditLog`) | Done (PR `#17`) | Done (PR `#49`) | Unit + IT (PR `#41`) | **Done** |
| `PBI-05` | Quản lý Danh mục Căn hộ (30 tầng) | Done (PR `#10`) | Done (PR `#18`, `#42`) | Jest + Vitest pass | **Done** |
| `PBI-06` | Quản lý Hộ khẩu & Đồng bộ Căn hộ | Done (PR `#13`) | Done (PR `#18`, `#20`, `#42`) | Jest + Vitest pass | **Done** |
| `PBI-07` | Nghiệp vụ Tách hộ & Đổi chủ hộ | Done (PR `#21`) | Done (PR `#20`, `#35`) | Jest + Vitest pass | **Done** |
| `PBI-08` | Quản lý Nhân khẩu & Lịch sử Biến động | Done (PR `#22`) | Done (PR `#23`) | Jest + Vitest pass | **Done** |
| `PBI-09` | Tạm trú / Tạm vắng & Xuất Cơ quan chức năng | Done (PR `#29`) | Done (PR `#25`, `#36`) | Jest + Vitest pass | **Done** |
| `PBI-10` | Danh mục Khoản thu & Định mức Đơn giá | Done (PR `#15`) | In Review (PR `#53`) | Jest + Vitest | **In Review** |
| `PBI-11` | Đợt đóng góp Quỹ tự nguyện | Done (PR `#15`) | In Review (PR `#56`) | Jest + Vitest | **In Review** |
| `PBI-12` | Tạo, Phát hành & Chốt sổ Kỳ thu tháng | Done (PR `#19`) | In Review (PR `#54`) | Jest + Vitest | **In Review** |
| `PBI-13` | Thu phí ACID, Idempotency & Biên lai | Done (PR `#33`) | In Review (PR `#57`) | Jest + Vitest | **In Review** |
| `PBI-14` | Hủy phiếu thu & Hoàn nguyên Công nợ | Done (PR `#33`) | In Review (PR `#59`) | Jest + Vitest | **In Review** |
| `PBI-15` | Dashboard Tổng quan KPI & Biểu đồ v1.0 | Done (PR `#38`) | Done (PR `#36`, `#50`) | Jest + Vitest pass | **Done** |
| `PBI-16` | Tra cứu Công nợ & Xuất Báo cáo Excel/CSV | Stats Done (PR `#38`), Export In Review (PR `#43`) | Done (PR `#47`) | Jest + Vitest pass | **FE Done / BE In Review** |
| `PBI-17` | Quản lý Phương tiện gửi xe | In Review (PR `#52`) | In Review (PR `#58`) | Jest + Vitest (`VehicleManagementPage`) | **In Review** |
| `PBI-18` | Tính Phí gửi xe hàng tháng (`ParkingFeeStrategy`) | Done (PR `#51`) | In Review (PR `#58`) | Jest + Vitest (`ParkingFeeSummaryPage`) | **In Review** |
| `PBI-19` | Import Bảng kê Thu hộ Điện–Nước–Internet | Done (PR `#51`) | Ready for PR (`feat/fe-utilities-responsive-docs`) | Jest + Vitest (`UtilityImportPage`) | **In Review** |
| `PBI-20` | Thu phí Tổng hợp v2.0 | Done (PR `#19`, `#33`, `#51`) | In Review (PR `#57`) | Jest + Vitest | **In Review** |
| `PBI-21` | Thống kê & Đối soát Thu hộ tách bạch BQT | In Review (PR `#43` / pending `v2-summary`) | Ready for PR (`feat/fe-utilities-responsive-docs`) | Vitest (`UtilityReconciliationPage`) | **In Review** |
| `PBI-22` | Hardening RBAC, Responsive & Kiểm thử Hồi quy | CI PG Container (PR `#46`) | Responsive polish hoàn tất trên tất cả trang | Vitest FE + Jest BE + RBAC Matrix (PR `#40`) | **In Progress** |
| `PBI-23` | Tài liệu Thiết kế, 6 loại UML & Báo cáo Test | Architecture/ERD/Component (PR `#17`) | Use Cases (PR `#45`), Activity 6 sơ đồ, Backlog sync | Test Plan (PR `#40`); chờ bộ báo cáo thực thi | **In Progress** |
| `PBI-24` | Triển khai Live Production, Slide & Video Demo | Planned | Planned | Nghiệm thu cuối kỳ | **Planned** |

---

## 3. Chi tiết Product Backlog — Sprint 1 (v1.0: PBI-01 → PBI-16)

### Epic 1: Xác thực Dual-Token, Tài khoản BQT & Kiểm toán (`EP-01`)

#### `PBI-01` — Đăng nhập, Đăng xuất & Làm mới phiên Dual-Token
- **Ánh xạ SRS:** `FR-01`, `NFR-01`, `NFR-03` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV1 (BE) / TV4 (FE)
- **Mô tả:** Là thành viên BQT, tôi muốn đăng nhập/đăng xuất an toàn và tự động gia hạn phiên làm việc mà không bị mất thao tác giữa chừng.
- **Acceptance Criteria (AC):**
  - `POST /api/auth/login` kiểm tra mật khẩu bằng `bcryptjs`, cấp Access Token + Refresh Token trong **HttpOnly Secure Cookie** và lưu SHA-256 `tokenHash` vào bảng `refresh_tokens`.
  - Áp dụng `express-rate-limit` cho `/api/auth` để chống brute-force (`429 Too Many Requests` khi vượt ngưỡng).
  - `POST /api/auth/refresh` cấp lại Access Token khi Refresh Token hợp lệ và `isRevoked = false`; `POST /api/auth/logout` thu hồi `RefreshToken` và xóa cookie.
  - Sai tên đăng nhập, sai mật khẩu hoặc tài khoản có `status = DISABLED` khi đăng nhập đều trả cùng mã lỗi `401 INVALID_CREDENTIALS` (tránh lộ username tồn tại); `401 ACCOUNT_DISABLED` chỉ trả khi kiểm tra phiên đang hoạt động, `refresh`, `GET /api/auth/me` hoặc `change-password`.
  - Trang `LoginPage.jsx` hiển thị thông báo lỗi rõ ràng, tự động chuyển hướng theo vai trò sau khi đăng nhập thành công.

#### `PBI-02` — Quản lý Hồ sơ cá nhân & Đổi mật khẩu
- **Ánh xạ SRS:** `FR-02`, `NFR-01` | **Ưu tiên:** `Must Have` | **Estimate:** `3 pts` | **Phụ trách:** TV1 (BE) / TV4 (FE)
- **Mô tả:** Là người dùng đã đăng nhập, tôi muốn xem thông tin tài khoản, cập nhật hồ sơ cá nhân và tự đổi mật khẩu định kỳ.
- **Acceptance Criteria (AC):**
  - `GET /api/auth/me` trả thông tin người dùng hiện tại (không trả `passwordHash`).
  - `PATCH /api/users/profile` cho phép sửa `fullName`, `email`, `phone` (tối thiểu 1 trường); không cho tự đổi `role`, `status` hay `username`; validate đầu vào bằng `Zod`.
  - `PATCH /api/auth/change-password` bắt buộc nhập đúng mật khẩu cũ, cập nhật `passwordChangedAt` và thu hồi các `RefreshToken` cũ để vô hiệu hóa các phiên đăng nhập cũ.
  - Trang `ProfileChangePasswordPage.jsx` kiểm tra khớp mật khẩu mới ở client và hiển thị Toast thông báo thành công/lỗi.

#### `PBI-03` — Quản lý Tài khoản BQT, Phân quyền RBAC & Soft-Disable
- **Ánh xạ SRS:** `FR-03`, `NFR-02` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV1 (BE) / TV4 (FE)
- **Mô tả:** Là `ADMIN` (Trưởng BQT), tôi muốn tạo tài khoản mới, đổi vai trò (`ADMIN`, `ACCOUNTANT`, `STAFF`) và vô hiệu hóa/mở khóa tài khoản nhân sự.
- **Acceptance Criteria (AC):**
  - Chỉ `ADMIN` được truy cập `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status`; `ACCOUNTANT` và `STAFF` bị trả `403 Forbidden`.
  - Không xóa cứng `User`; khi chuyển `status = DISABLED`, hệ thống thu hồi toàn bộ `RefreshToken` của user đó và middleware `verifyActiveUser` chặn ngay các Access Token còn hạn ở request kế tiếp.
  - `DomainEventBus` phát sự kiện để `AuditLogObserver` lưu vết hành động tạo/đổi quyền/khóa tài khoản.
  - Trang `UserManagementPage.jsx` có bảng danh sách, bộ lọc theo vai trò/trạng thái và hộp thoại xác nhận trước khi vô hiệu hóa.

#### `PBI-04` — Tra cứu Nhật ký kiểm toán (`AuditLog`)
- **Ánh xạ SRS:** `FR-04` | **Ưu tiên:** `Should Have` | **Estimate:** `3 pts` | **Phụ trách:** TV1 (BE) / TV4 (FE)
- **Mô tả:** Là `ADMIN`, tôi muốn tra cứu toàn bộ nhật ký kiểm toán các thao tác tài chính, nhân khẩu và tài khoản để phục vụ kiểm tra minh bạch.
- **Acceptance Criteria (AC):**
  - `GET /api/audit-logs` chỉ mở cho `ADMIN`, hỗ trợ lọc theo `actorId`, `action`, `entityType`, khoảng ngày (`from`, `to`) và phân trang `{ items, meta }`.
  - Trang `AuditLogPage.jsx` hiển thị thời gian, người thực hiện, hành động, đối tượng và chi tiết JSON (`detail`) dễ đọc.

---

### Epic 2: Quản lý Căn hộ, Hộ khẩu, Nhân khẩu & Tạm trú/Tạm vắng (`EP-02`)

#### `PBI-05` — Quản lý Danh mục Căn hộ (30 tầng)
- **Ánh xạ SRS:** `FR-05` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `STAFF` hoặc `ADMIN`, tôi muốn quản lý danh sách căn hộ theo tầng, loại căn hộ (`KIOSK`, `PODIUM`, `RESIDENTIAL`, `PENTHOUSE`), diện tích m² và trạng thái sử dụng.
- **Acceptance Criteria (AC):**
  - `GET /api/apartments` hỗ trợ tìm kiếm theo `code`, lọc theo `floor` (1–30), `type`, `status` (`VACANT`/`OCCUPIED`) và phân trang.
  - `POST /api/apartments` chỉ cho phép `ADMIN`/`STAFF`, validate `areaSqm > 0`, chống trùng `code` (`409 DUPLICATE_ENTRY`).
  - `ACCOUNTANT` chỉ có quyền xem danh sách (`403` nếu thêm/sửa).
  - Trang `ApartmentListPage.jsx` hiển thị thẻ/bảng trực quan theo tầng và trạng thái căn hộ.

#### `PBI-06` — Quản lý Hồ sơ Hộ khẩu & Đồng bộ Trạng thái Căn hộ
- **Ánh xạ SRS:** `FR-06`, `NFR-04` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `STAFF`, tôi muốn tạo và cập nhật hồ sơ hộ khẩu gắn với căn hộ, đồng thời xem chi tiết thành viên và lịch sử nộp phí của hộ.
- **Acceptance Criteria (AC):**
  - `GET /api/households` và `GET /api/households/:id` trả thông tin hộ, căn hộ, chủ hộ, danh sách thành viên.
  - `POST /api/households` và `PATCH /api/households/:id` bọc trong `prisma.$transaction`: tạo hộ `ACTIVE` tự động đổi `Apartment.status = OCCUPIED`; khi không còn hộ `ACTIVE` nào tại căn hộ thì tự động chuyển `Apartment.status = VACANT`.
  - Trang `HouseholdListPage.jsx` và `HouseholdDetailPage.jsx` hiển thị đầy đủ thông tin hộ, danh sách nhân khẩu thuộc hộ và tab lịch sử nộp phí.

#### `PBI-07` — Nghiệp vụ Tách hộ & Đổi chủ hộ
- **Ánh xạ SRS:** `FR-07`, `FR-08`, `NFR-04` | **Ưu tiên:** `Must Have` | **Estimate:** `8 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `STAFF`, tôi muốn thực hiện tách một số thành viên sang hộ khẩu mới hoặc đổi chủ hộ khi có thay đổi gia đình mà vẫn bảo toàn lịch sử cư trú.
- **Acceptance Criteria (AC):**
  - `POST /api/households/:id/split` thực hiện trong `prisma.$transaction`: tạo hộ mới tại căn hộ đích, chuyển danh sách `residentIds` được chọn, gán `newHeadResidentId`, từ chối tách nếu làm hộ cũ trống hoặc tách mất chủ hộ hiện tại khi chưa đổi chủ hộ.
  - `PATCH /api/households/:id/change-head` xác nhận nhân khẩu mới thuộc cùng hộ và `isActive = true`, cập nhật `headResidentId` và `relationshipToHead`.
  - Cả hai thao tác tự động ghi `ResidentHistory` (`SPLIT` / `CHANGE_HEAD`) và phát sự kiện `RESIDENCY_CHANGED` ghi `AuditLog`.
  - Trên `HouseholdDetailPage.jsx`, cung cấp Modal Tách hộ và Modal Đổi chủ hộ có chọn thành viên trực quan và validate trước khi gửi.

#### `PBI-08` — Quản lý Nhân khẩu & Lịch sử Biến động
- **Ánh xạ SRS:** `FR-09`, `NFR-04` | **Ưu tiên:** `Must Have` | **Estimate:** `8 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `STAFF`, tôi muốn thêm, sửa, ghi nhận chuyển đi (soft-delete) nhân khẩu và tra cứu toàn bộ lịch sử biến động nhân khẩu của tòa nhà.
- **Acceptance Criteria (AC):**
  - `POST /api/residents` và `PATCH /api/residents/:id` kiểm tra chống trùng `cccd` (`409`).
  - `DELETE /api/residents/:id` thực hiện soft-delete (`isActive = false`, `residencyStatus = MOVED_OUT`) và chuyển các khai báo tạm trú/tạm vắng đang `ACTIVE` của nhân khẩu sang `EXPIRED`; từ chối với mã `409 Conflict` nếu nhân khẩu đang là `headResidentId` của hộ (yêu cầu đổi chủ hộ trước).
  - Mọi biến động (`MOVE_IN`, `MOVE_OUT`, `SPLIT`, `CHANGE_HEAD`, cập nhật trạng thái cư trú) tự động lưu bản ghi vào `resident_histories` kèm `recordedById`.
  - Hoàn thiện `ResidentListPage.jsx` và `ResidentHistoryPage.jsx` hỗ trợ lọc theo hộ khẩu, loại biến động và khoảng thời gian.

#### `PBI-09` — Quản lý Tạm trú / Tạm vắng & Xuất Dữ liệu Cơ quan chức năng
- **Ánh xạ SRS:** `FR-10`, `FR-11` | **Ưu tiên:** `Should Have` | **Estimate:** `5 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `STAFF`, tôi muốn quản lý khai báo tạm trú/tạm vắng và trích xuất nhanh gói dữ liệu cư trú gửi công an phường/cơ quan chức năng.
- **Acceptance Criteria (AC):**
  - `GET, POST /api/temporary-residences` và `PATCH /api/temporary-residences/:id` (`ACCOUNTANT` chỉ có quyền xem `GET`) phân loại `TEMPORARY_RESIDENCE` / `TEMPORARY_ABSENCE`, kiểm tra `endDate >= startDate`, quản lý trạng thái `ACTIVE` / `EXPIRED` / `CANCELLED` và đồng bộ `Resident.residencyStatus` trong transaction.
  - `GET /api/residents/authority-export` hỗ trợ xem trước JSON hoặc tải file `.xlsx`/`.csv` (UTF-8 BOM) danh sách hộ khẩu, nhân khẩu đang cư trú và hồ sơ tạm trú/tạm vắng theo bộ lọc.
  - Hoàn thiện `TemporaryResidencePage.jsx` và `AuthorityExportPage.jsx`.

---

### Epic 3: Danh mục Khoản thu, Định mức & Quỹ tự nguyện (`EP-03`)

#### `PBI-10` — Quản lý Danh mục Khoản thu & Định mức Đơn giá
- **Ánh xạ SRS:** `FR-12` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV3 (BE) / TV4 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn cấu hình danh mục khoản thu (Phí dịch vụ 2.500–16.500 đ/m², Phí quản lý ≥ 7.000 đ/m², v.v.) và theo dõi lịch sử thay đổi đơn giá minh bạch.
- **Acceptance Criteria (AC):**
  - `GET/POST/PATCH/DELETE /api/fee-types` cho phép `ACCOUNTANT`/`ADMIN` tạo và cập nhật `code`, `name`, `category` (`MANDATORY`, `VOLUNTARY`, `PARKING`, `UTILITY`), `calculationMethod`, `unitPrice` (VND nguyên đồng), `unit`, `isActive`.
  - Validate khung đơn giá dịch vụ (2.500 – 16.500 đ/m²) và phí quản lý (≥ 7.000 đ/m²); mọi cập nhật `unitPrice` tự động ghi `AuditLog` (giá cũ → giá mới) và không làm sai lệch `InvoiceItem` đã phát hành trước đó.
  - Hoàn thiện `FeeTypeListPage.jsx` và `FeeRateHistoryPage.jsx` (hiển thị bảng khoản thu và lịch sử thay đổi đơn giá từ `AuditLog`).

#### `PBI-11` — Quản lý Đợt đóng góp Quỹ tự nguyện
- **Ánh xạ SRS:** `FR-13` | **Ưu tiên:** `Must Have` | **Estimate:** `3 pts` | **Phụ trách:** TV3 (BE) / TV4 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn khởi tạo và quản lý các đợt vận động quỹ tự nguyện (Quỹ vì người nghèo, Quỹ biển đảo, Quỹ khuyến học...) để thu riêng không ép buộc vào hóa đơn tháng.
- **Acceptance Criteria (AC):**
  - `GET /api/voluntary-campaigns` và `POST /api/voluntary-campaigns` thao tác trên `FeeType` có `category = VOLUNTARY`, `calculationMethod = VOLUNTARY`.
  - Trang `VoluntaryCampaignPage.jsx` cho phép tạo đợt vận động mới, bật/tắt trạng thái tiếp nhận và xem tiến độ tổng tiền đã quyên góp theo từng quỹ.

---

### Epic 4: Lập Kỳ thu, Thu phí ACID, Biên lai & Hủy phiếu (`EP-04`)

#### `PBI-12` — Tạo, Phát hành & Chốt sổ Kỳ thu tháng (Strategy + Snapshot)
- **Ánh xạ SRS:** `FR-14`, `NFR-04` | **Ưu tiên:** `Must Have` | **Estimate:** `8 pts` | **Phụ trách:** TV3 (BE) / TV4 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn tạo kỳ thu hàng tháng, tự động sinh hóa đơn cho toàn bộ hộ đang cư trú và chốt sổ khi hết kỳ.
- **Acceptance Criteria (AC):**
  - `POST /api/billing-periods` đảm bảo duy nhất `(year, month)` (`409` nếu trùng).
  - `POST /api/billing-periods/:id/generate` dùng `IFeeCalculationStrategy` (`AreaBasedFeeStrategy`, v.v.) tính cho từng hộ `ACTIVE`, bọc `prisma.$transaction`, lưu snapshot `feeName` và `unitPrice` lên `InvoiceItem`, chống sinh trùng `(billingPeriodId, householdId)`.
  - `PATCH /api/billing-periods/:id/close` chuyển kỳ sang `CLOSED`; kỳ đã chốt không cho phép phát hành lại hoặc sửa hóa đơn.
  - Hoàn thiện `BillingPeriodListPage.jsx`, `BillingPeriodDetailPage.jsx` và `InvoiceDetailPage.jsx`.

#### `PBI-13` — Thu phí Giao dịch ACID, Chống trùng lặp & Xuất Biên lai
- **Ánh xạ SRS:** `FR-15`, `NFR-04`, `NFR-05` | **Ưu tiên:** `Must Have` | **Estimate:** `13 pts` | **Phụ trách:** TV3 (BE) / TV4 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn ghi nhận thu tiền cho hóa đơn bắt buộc hoặc đóng góp quỹ tự nguyện (nộp đủ hoặc một phần), chống bấm nhầm gửi lặp và in biên lai cho cư dân.
- **Acceptance Criteria (AC):**
  - `POST /api/payments` kiểm tra nguyên tắc **XOR** (`invoiceId != null` HOẶC `feeTypeId != null`), bắt buộc header/field `Idempotency-Key` duy nhất (chống double-submit), không cho nộp vượt số dư nợ hóa đơn.
  - Bọc trong `prisma.$transaction`; phát sự kiện `PAYMENT_RECORDED` qua `DomainEventBus` để `InvoiceStatusObserver` cập nhật `Invoice.paidAmount` & `status` (`UNPAID` → `PARTIAL` → `PAID`) và `AuditLogObserver` ghi vết.
  - `GET /api/payments/:id/receipt` trả đầy đủ dữ liệu in biên lai; `GET /api/households/:id/payment-history` trả lịch sử nộp của từng hộ.
  - Hoàn thiện `PaymentCollectionPage.jsx` (tự sinh UUID `Idempotency-Key` mỗi lần mở form thu), `ReceiptPrintPage.jsx` và `PaymentHistoryPage.jsx`.

#### `PBI-14` — Hủy phiếu thu sai sót có lý do & Hoàn nguyên Công nợ
- **Ánh xạ SRS:** `FR-16`, `NFR-04` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV3 (BE) / TV4 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn hủy phiếu thu khi ghi nhầm số tiền/hộ gia đình để hệ thống tự động hoàn trả trạng thái nợ và lưu vết kiểm toán.
- **Acceptance Criteria (AC):**
  - `POST /api/payments/:id/void` bắt buộc `voidReason` (không rỗng), chỉ hủy phiếu đang `COMPLETED` (`409` nếu đã `VOIDED`).
  - Trong `prisma.$transaction`: cập nhật `Payment.status = VOIDED`, `voidedAt`, phát sự kiện `PAYMENT_VOIDED` để `InvoiceStatusObserver` trừ lại `Invoice.paidAmount` và hoàn nguyên `UNPAID`/`PARTIAL`, đồng thời ghi `AuditLog`.
  - Hoàn thiện `VoidPaymentPage.jsx` bắt buộc nhập lý do hủy và hiển thị đối chiếu danh sách phiếu đã hủy.

---

### Epic 5: Dashboard KPI, Tra cứu công nợ & Xuất Báo cáo (`EP-05`)

#### `PBI-15` — Dashboard Tổng quan KPI & Biểu đồ Thống kê v1.0
- **Ánh xạ SRS:** `FR-17`, `FR-18`, `NFR-06` | **Ưu tiên:** `Must Have` | **Estimate:** `8 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là thành viên BQT, tôi muốn xem ngay trên Dashboard số lượng căn hộ/hộ khẩu/nhân khẩu, tổng phải thu, tổng đã thu, công nợ tồn, tỷ lệ hoàn thành kỳ thu và biểu đồ so sánh theo tháng/quỹ tự nguyện.
- **Acceptance Criteria (AC):**
  - `GET /api/stats/dashboard` chỉ tính tiền đã thu từ phiếu có `status = COMPLETED` (loại trừ `VOIDED`).
  - `GET /api/stats/by-period` (lọc theo `year`) và `GET /api/stats/voluntary` trả dữ liệu tổng hợp theo kỳ và theo từng quỹ `VOLUNTARY`.
  - Nâng cấp `DashboardPage.jsx` hiển thị 4–6 KPI Cards + biểu đồ Recharts (cột thu/nợ theo tháng và phân bổ quỹ tự nguyện), tải dữ liệu ổn định và responsive trên Mobile/Tablet/Desktop.

#### `PBI-16` — Tra cứu Công nợ đa tiêu chí & Xuất Báo cáo Excel/CSV (Mẫu Hình 1-1)
- **Ánh xạ SRS:** `FR-19`, `FR-20`, `NFR-06` | **Ưu tiên:** `Must Have` | **Estimate:** `8 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `ACCOUNTANT` hoặc thành viên BQT, tôi muốn lọc danh sách hộ còn nợ và xuất sổ thu phí tháng, sổ quỹ tự nguyện ra file Excel/CSV đúng biểu mẫu thực tế.
- **Acceptance Criteria (AC):**
  - `GET /api/stats/debtors` lọc theo `billingPeriodId`, `floor`, `status` (`UNPAID`/`PARTIAL`), tìm kiếm mã căn hộ/tên chủ hộ, có phân trang.
  - `GET /api/reports/export/monthly` và `GET /api/reports/export/voluntary` sử dụng `IReportExportStrategy` (`ExcelExportStrategy` dùng `exceljs`, `CsvExportStrategy` có UTF-8 BOM `\uFEFF`); riêng file quỹ tự nguyện có cột động theo từng quỹ, tổng cộng và cột ký nhận khớp mẫu **Hình 1-1**.
  - Hoàn thiện `DebtLookupPage.jsx` và `ReportExportPage.jsx` (cho phép chọn loại báo cáo, kỳ thu/năm và định dạng `.xlsx`/`.csv`).

---

## 4. Chi tiết Product Backlog — Sprint 2 (v2.0: PBI-17 → PBI-24)

### Epic 6 & Mở rộng Báo cáo v2.0 (`EP-06`, `EP-05`)

#### `PBI-17` — Quản lý Danh sách Phương tiện gửi xe
- **Ánh xạ SRS:** `FR-21` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `STAFF`, tôi muốn đăng ký, cập nhật và ngừng gửi phương tiện (xe máy, ô tô) gắn với từng hộ gia đình để phục vụ tính phí hầm gửi xe hàng tháng.
- **Acceptance Criteria (AC):**
  - `GET/POST/PATCH/DELETE /api/vehicles` hỗ trợ lọc theo hộ, loại xe (`MOTORBIKE`, `CAR`), trạng thái `isActive`.
  - Chống trùng `licensePlate` đang hoạt động (`409 Conflict`).
  - `DELETE /api/vehicles/:id` thực hiện **soft-unregister** (`isActive = false`, cập nhật `unregisteredAt`) để giữ lịch sử tính cước.
  - Hoàn thiện `VehicleManagementPage.jsx` cho phép đăng ký xe mới, sửa biển số và xác nhận ngừng gửi xe.

#### `PBI-18` — Tính Phí gửi xe hàng tháng gộp Kỳ thu (`ParkingFeeStrategy`)
- **Ánh xạ SRS:** `FR-22` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV3 (BE) / TV5 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn hệ thống tự động tính phí gửi xe (70.000đ/xe máy/tháng và 1.200.000đ/ô tô/tháng) gộp vào hóa đơn kỳ thu tháng.
- **Acceptance Criteria (AC):**
  - `POST /api/billing-periods/:id/calculate-parking` sử dụng `ParkingFeeStrategy` quét danh sách `Vehicle` đang `isActive = true` của từng hộ và tạo/cập nhật `InvoiceItem` với snapshot đơn giá.
  - Không cho chạy tính phí nếu kỳ thu đã `CLOSED`.
  - Hoàn thiện `ParkingFeeSummaryPage.jsx` hiển thị bảng tổng hợp số xe máy, số ô tô và tổng tiền gửi xe theo hộ trong kỳ.

#### `PBI-19` — Import Bảng kê Thu hộ Điện – Nước – Internet (Preview & Commit)
- **Ánh xạ SRS:** `FR-23`, `NFR-04` | **Ưu tiên:** `Must Have` | **Estimate:** `13 pts` | **Phụ trách:** TV3 (BE) / TV5 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn tải file mẫu, upload bảng kê cước Điện–Nước–Internet, xem trước và kiểm tra lỗi từng dòng trước khi chốt phát hành vào công nợ hộ gia đình.
- **Acceptance Criteria (AC):**
  - `GET /api/utilities/template` trả file Excel/CSV mẫu chuẩn cột (`apartmentCode`, `utilityType`, `oldIndex`, `newIndex`, `amount`).
  - `POST /api/utilities/import/preview` parse file và kiểm tra lỗi từng dòng: mã căn hộ tồn tại, `newIndex >= oldIndex`, `amount >= 0`, phát hiện trùng `(billingPeriodId, apartmentId, utilityType)`.
  - `POST /api/utilities/import/commit` bọc `prisma.$transaction` lưu vào `utility_bills` và dùng `UtilityImportFeeStrategy` gộp vào hóa đơn kỳ thu.
  - Hoàn thiện `UtilityImportPage.jsx` với khu vực kéo-thả file, bảng preview tô đỏ từng dòng lỗi kèm lý do cụ thể và chỉ bật nút Commit khi dữ liệu hợp lệ.

#### `PBI-20` — Thu phí Tổng hợp v2.0 (Chung cư + Gửi xe + Thu hộ + Tự nguyện)
- **Ánh xạ SRS:** `FR-15`, `FR-22`, `FR-23` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV3 (BE) / TV4 (FE)
- **Mô tả:** Là `ACCOUNTANT`, tôi muốn khi cư dân đến nộp tiền có thể xem và thu gộp các khoản phí chung cư, phí gửi xe và tiền thu hộ Điện–Nước–Internet trên cùng một giao diện thanh toán.
- **Acceptance Criteria (AC):**
  - Nâng cấp `PaymentCollectionPage.jsx` và `InvoiceDetailPage.jsx` hiển thị rõ từng dòng `InvoiceItem` phân nhóm theo `FeeCategory` (`MANDATORY`, `PARKING`, `UTILITY`).
  - Giao dịch thu tiền vẫn đảm bảo `Idempotency-Key`, nộp một phần (`PARTIAL`) và in biên lai chi tiết theo từng hạng mục.

#### `PBI-21` — Thống kê & Đối soát Thu hộ Điện – Nước – Internet tách bạch doanh thu BQT
- **Ánh xạ SRS:** `FR-24`, `FR-17` | **Ưu tiên:** `Should Have` | **Estimate:** `5 pts` | **Phụ trách:** TV2 (BE) / TV5 (FE)
- **Mô tả:** Là `ACCOUNTANT` hoặc `ADMIN`, tôi muốn xem thống kê và xuất bảng đối soát phần tiền thu hộ tách biệt hoàn toàn với doanh thu phí quản lý/dịch vụ của BQT.
- **Acceptance Criteria (AC):**
  - `GET /api/stats/v2-summary` trả số liệu tách riêng doanh thu gửi xe và tổng thu hộ theo từng loại `ELECTRICITY`/`WATER`/`INTERNET` và trạng thái (`IMPORTED`/`BILLED`/`PAID`).
  - `GET /api/reports/export/utilities` xuất file `.xlsx`/`.csv` đối soát chi tiết theo căn hộ và kỳ thu.
  - Hoàn thiện `UtilityReconciliationPage.jsx` và cập nhật khối thống kê v2 trên `DashboardPage.jsx`.

#### `PBI-22` — Hardening Bảo mật RBAC, Responsive Toàn ứng dụng & Kiểm thử Hồi quy E2E
- **Ánh xạ SRS:** `NFR-02`, `NFR-03`, `NFR-08`, `NFR-09` | **Ưu tiên:** `Must Have` | **Estimate:** `8 pts` | **Phụ trách:** TV1, TV4, TV5, TV6
- **Mô tả:** Là thành viên nhóm phát triển, chúng tôi cần rà soát bảo mật 59 API endpoints, tối ưu hiển thị Responsive toàn app và chạy thông suốt bộ kiểm thử tự động v1 + v2.
- **Acceptance Criteria (AC):**
  - Toàn bộ 59 endpoints được phủ Jest Unit Test (BE ≥ 165 cases), Vitest FE (≥ 90 cases) và Jest+Supertest Integration Test trên PostgreSQL 15 container.
  - Hoàn thiện 4 kịch bản E2E test liên phân hệ và kiểm tra Responsive 28 màn hình trên Desktop (≥ 1280px), Tablet và Mobile.
  - GitHub Actions CI (`lint`, `prisma validate`, `test:unit`, `test:it`, `frontend test`, `frontend build`) đạt trạng thái xanh 100%.

#### `PBI-23` — Hoàn thiện Bộ Tài liệu Thiết kế, 6 loại UML & 4 Báo cáo Kiểm thử
- **Ánh xạ SRS:** `NFR-07`, `NFR-08` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** Cả nhóm (TV1–TV6)
- **Mô tả:** Là nhóm đồ án IT3180, chúng tôi cần hoàn thiện đồng bộ bộ tài liệu phân tích thiết kế, 6 sơ đồ UML khớp 100% mã nguồn và bộ hồ sơ báo cáo kiểm thử.
- **Acceptance Criteria (AC):**
  - Đầy đủ `PRODUCT_VISION.md`, `SRS.md`, `PRODUCT_BACKLOG.md`, `USER_STORIES.md`, `Sprint Backlogs`, `DESIGN_PATTERNS.md`, `ARCHITECTURE.md`, `Traceability Matrix`.
  - Đầy đủ 6 loại UML (`Use Case`, `Activity`, `Class`, `Sequence`, `Component`, `Deployment`) và `Database ERD` khớp thực tế 15 bảng.
  - Đủ `Test Plan`, `Manual Test Cases` (≥ 80 cases) và 4 báo cáo kiểm thử (`Execution`, `Bug`, `Evidence`, `Regression`).

#### `PBI-24` — Triển khai Live Production, Slide Bảo vệ & Video Demo
- **Ánh xạ SRS:** `NFR-10` | **Ưu tiên:** `Must Have` | **Estimate:** `5 pts` | **Phụ trách:** TV1, TV4, TV5, TV6
- **Mô tả:** Là nhóm đồ án, chúng tôi cần triển khai sản phẩm lên môi trường cloud live và hoàn thiện tài liệu nghiệm thu để bảo vệ đồ án cuối kỳ.
- **Acceptance Criteria (AC):**
  - Frontend chạy live trên **Vercel**, Backend chạy live trên **Render/Railway**, Database chạy trên **Supabase PostgreSQL**, `GET /api/health` trả `200 OK` và xác nhận kết nối DB.
  - Bộ tài khoản mẫu 3 vai trò (`admin`, `accountant`, `staff`) hoạt động ổn định với dữ liệu seed sạch (không PII thật).
  - Hoàn thiện Slide thuyết trình (15–20 trang) và Video Demo thao tác thực tế (7–10 phút) cho cả v1.0 và v2.0.
