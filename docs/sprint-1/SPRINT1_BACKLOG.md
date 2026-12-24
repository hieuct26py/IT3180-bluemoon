# SPRINT 1 BACKLOG — BLUEMOON v1.0

| Thuộc tính | Thông tin |
|---|---|
| **Người chủ trì** | **TV6** — QA Automation & PM |
| **Người review** | **TV1** (BE Lead), **TV4** (FE Lead) |
| **Thời gian** | Tuần 1 → Tuần 4 (bắt đầu: 15/12/2026, Sprint Review: 20/12/2026) |
| **Phạm vi** | 16 PBI (PBI-01 → PBI-16), 45 User Stories (US-01 → US-45), **97 điểm** |
| **Tài liệu gốc** | `docs/PRODUCT_BACKLOG.md`, `docs/USER_STORIES.md`, `docs/api/openapi.yaml` |
| **Cập nhật trạng thái** | 18/12/2026, thay đổi đến 21/12/2026 ở mục 3.7 |

---

## 1. Mục tiêu Sprint

> Phát hành **BlueMoon v1.0 chạy live**: BQT đăng nhập theo vai trò, quản lý căn hộ, hộ khẩu, nhân khẩu, tạm trú/tạm vắng, cấu hình khoản thu, lập kỳ thu, thu phí có biên lai và hủy phiếu, xem Dashboard và xuất báo cáo Excel/CSV.

Sprint 1 được coi là đạt khi:
1. Cả 16 PBI thỏa Definition of Done trong `docs/PRODUCT_BACKLOG.md`.
2. Integration Test (Supertest) phủ toàn bộ API v1 và chạy xanh trên GitHub Actions.
3. Frontend chạy trên Vercel, Backend trên Render, database trên Supabase, `GET /api/health` trả `200`.
4. Có đủ 4 báo cáo kiểm thử Sprint 1 trong `tests/reports/`.

---

## 2. Phạm vi Sprint

| PBI | Tên | Điểm | User Stories | BE | FE | Contract |
|---|---|---:|---|---|---|:---:|
| PBI-01 | Đăng nhập, Đăng xuất & Làm mới phiên | 5 | US-01 → US-03 | TV1 | TV4 | ✅ |
| PBI-02 | Hồ sơ cá nhân & Đổi mật khẩu | 3 | US-04, US-05 | TV1 | TV4 | ✅ |
| PBI-03 | Quản lý tài khoản BQT & Soft-Disable | 5 | US-06 → US-08 | TV1 | TV4 | ✅ |
| PBI-04 | Tra cứu Nhật ký kiểm toán | 3 | US-09 | TV1 | TV4 | ✅ |
| PBI-05 | Danh mục Căn hộ | 5 | US-10, US-11 | TV2 | TV5 | 🔄 |
| PBI-06 | Hồ sơ Hộ khẩu | 5 | US-12 → US-14 | TV2 | TV5 | 🔄 |
| PBI-07 | Tách hộ & Đổi chủ hộ | 8 | US-15, US-16 | TV2 | TV5 | 🔄 |
| PBI-08 | Nhân khẩu & Lịch sử biến động | 8 | US-17 → US-21 | TV2 | TV5 | 🔄 |
| PBI-09 | Tạm trú/Tạm vắng & Xuất dữ liệu cơ quan chức năng | 5 | US-22 → US-24 | TV2 | TV5 | 🔄 |
| PBI-10 | Danh mục Khoản thu & Đơn giá | 5 | US-25 → US-27 | TV3 | TV4 | ⬜ |
| PBI-11 | Đợt đóng góp Quỹ tự nguyện | 3 | US-28, US-29 | TV3 | TV4 | ⬜ |
| PBI-12 | Tạo, phát hành & chốt sổ kỳ thu | 8 | US-30 → US-33 | TV3 | TV4 | ⬜ |
| PBI-13 | Thu phí, chống trùng & biên lai | 13 | US-34 → US-38 | TV3 | TV4 | ⬜ |
| PBI-14 | Hủy phiếu thu sai sót | 5 | US-39, US-40 | TV3 | TV4 | ⬜ |
| PBI-15 | Dashboard KPI & Biểu đồ | 8 | US-41, US-42 | TV2 | TV5 | ⬜ |
| PBI-16 | Tra cứu công nợ & Xuất báo cáo | 8 | US-43 → US-45 | TV2 | TV5 | ⬜ |
| **Tổng** | | **97** | **45 US** | | | |

**Contract:** ✅ đã merge vào `main`, 🔄 đang chờ duyệt PR, ⬜ chưa viết (đợt 3).

**Phân bổ điểm:** EP-01 16 điểm (TV1/TV4), EP-02 31 điểm (TV2/TV5), EP-03 + EP-04 34 điểm (TV3/TV4), EP-05 16 điểm (TV2/TV5). TV4 phụ trách giao diện 50 điểm, nhiều nhất nhóm, nên cần ưu tiên dùng Mock để không phải chờ Backend.

---

## 3. Công việc chi tiết

**Trạng thái:** ✅ Xong (đã merge vào `main`), 🔄 Đang làm (có nhánh hoặc PR), ⬜ Chưa bắt đầu.

Mỗi PBI có 4 loại việc: Backend + Jest Unit Test, Frontend + Vitest, Contract + Mock (TV6), Integration Test Supertest (TV6).

### 3.1. Nền tảng chung

| ID | Việc | Người | Tuần | Trạng thái | Ghi chú |
|---|---|---|:---:|:---:|---|
| S1-01 | Khung Backend: cấu trúc thư mục, ESLint, Prettier, xử lý lỗi chung, chuẩn phản hồi | TV1 | 1 | ✅ | PR #1 |
| S1-02 | Prisma schema 15 bảng | TV1 | 1 | ✅ | PR #3 |
| S1-03 | `seed.js` dữ liệu mẫu, không có dữ liệu cá nhân thật | TV1 | 1 | ✅ | Đã có tài khoản 3 vai trò, căn hộ, hộ khẩu, nhân khẩu, khoản thu. Bổ sung dữ liệu tài chính khi có Kỳ thu |
| S1-04 | Product Vision & SRS | TV2 | 1 | ✅ | PR #2 |
| S1-05 | `DomainEventBus` + `AuditLogObserver` | TV1 | 1 | ✅ | PR #4 |
| S1-06 | GitHub Actions CI: lint, Prettier, `prisma validate`, unit test, build FE | TV2 | 1 | ✅ | PR #6 |
| S1-07 | Bổ sung CI chạy Integration Test trên PostgreSQL container | TV1 | 3 | ⬜ | Cần trước khi TV6 nộp PR test |
| S1-08 | Khung Frontend: Axios client tự refresh, `AuthContext`, `ProtectedRoute`, Layout | TV4 | 1–2 | 🔄 | Khung ban đầu đã có. Layout và Sidebar theo vai trò ở nhánh `feat/fe-residents-stats-setup` (TV5) |
| S1-09 | Bật MSW trong Frontend (`VITE_USE_MOCK`), cài `msw` | TV4 | 2 | ⬜ | Mock của TV6 đã có trong `frontend/src/mocks/` |
| S1-10 | Bộ component dùng chung: `DataTable`, `Modal`, `ConfirmDialog`, `FormField`, `Toast`... | TV4 | 2 | ⬜ | |
| S1-11 | Product Backlog | TV5 | 1 | ✅ | PR #9 |
| S1-12 | User Stories + Sprint 1 Backlog | TV6 | 1 | 🔄 | Tài liệu này |
| S1-13 | Contract + Mock đợt 1 (Auth, Tài khoản, Audit Log — 11 API) | TV6 | 1 | ✅ | PR #7 |
| S1-14 | Contract + Mock đợt 2 (Căn hộ, Hộ khẩu, Nhân khẩu, Tạm trú — 17 API) | TV6 | 1 | 🔄 | Nhánh `docs/api-contract-v1-residents` |
| S1-15 | Contract + Mock đợt 3 (Khoản thu, Kỳ thu, Thu phí, Thống kê — 23 API) | TV6 | 2 | ⬜ | Thu phí chờ chốt câu hỏi số 1 ở mục 6 |
| S1-16 | Postman Collection cho API v1 | TV6 | 2 | ⬜ | |
| S1-17 | Test Plan + ma trận RBAC (API × vai trò) | TV6 | 2 | ⬜ | |
| S1-18 | Khung Supertest + Test Fixtures | TV6 | 2 | ⬜ | Dùng database test riêng, không dùng chung database dev |
| S1-19 | Wireframe v1 | TV4 | 1 | ⬜ | |
| S1-20 | Use Case Diagram | TV4 | 2 | ⬜ | |
| S1-21 | Activity Diagram (5 luồng) | TV5 | 3 | ✅ | PR #9, làm sớm hơn kế hoạch |
| S1-22 | ERD v1 khớp database thật | TV2 | 4 | 🔄 | Đã có `docs/diagrams/erd.md` |
| S1-23 | Component Diagram | TV1 | 3 | ⬜ | |
| S1-24 | Class Diagram + Sequence Diagram v1 | TV3 | 4 | ⬜ | |
| S1-25 | Deployment Diagram v1 | TV1 | 4 | ⬜ | |

### 3.2. EP-01 — Xác thực, Tài khoản & Kiểm toán (16 điểm)

| ID | Việc | PBI / US | Người | Tuần | Trạng thái | Ghi chú |
|---|---|---|---|:---:|:---:|---|
| S1-26 | BE Auth: login, logout, refresh, me, đổi mật khẩu + rate limit + Unit Test | PBI-01, 02 / US-01 → 05 | TV1 | 2 | ✅ | PR #8 |
| S1-27 | BE Tài khoản: danh sách, cấp mới, đổi vai trò, khóa/mở khóa, sửa hồ sơ + Unit Test | PBI-02, 03 / US-04, 06 → 08 | TV1 | 2 | ✅ | PR #12 |
| S1-28 | BE `GET /api/audit-logs` + Unit Test | PBI-04 / US-09 | TV1 | 2 | ⬜ | Observer đã có, chưa có route |
| S1-29 | FE `LoginPage` theo contract, chuyển trang theo vai trò | PBI-01 / US-01 | TV4 | 2 | 🔄 | Đã có trang khung |
| S1-30 | FE giữ đăng nhập khi F5: gọi `GET /api/auth/me` lúc mở app | PBI-01 / US-02 | TV4 | 2 | ⬜ | |
| S1-31 | FE `ProfileChangePasswordPage` | PBI-02 / US-04, 05 | TV4 | 2 | ⬜ | |
| S1-32 | FE `UserManagementPage` | PBI-03 / US-06 → 08 | TV4 | 2 | ⬜ | |
| S1-33 | FE `AuditLogPage` | PBI-04 / US-09 | TV4 | 2 | ⬜ | |
| S1-34 | Vitest cho 4 màn hình Auth và Hệ thống | PBI-01 → 04 | TV4 | 3 | ⬜ | |
| S1-35 | Supertest IT: Auth + Tài khoản + Audit Log (11 API) | PBI-01 → 04 | TV6 | 2 | ⬜ | |

### 3.3. EP-02 — Căn hộ, Hộ khẩu, Nhân khẩu & Tạm trú (31 điểm)

| ID | Việc | PBI / US | Người | Tuần | Trạng thái | Ghi chú |
|---|---|---|---|:---:|:---:|---|
| S1-36 | BE Căn hộ: danh sách, thêm + Unit Test | PBI-05 / US-10, 11 | TV2 | 2 | ✅ | PR #10 |
| S1-37 | BE Hộ khẩu: danh sách, chi tiết, tạo, sửa + Unit Test | PBI-06 / US-12 → 14 | TV2 | 2 | ✅ | PR #13 |
| S1-38 | BE Hộ khẩu: bắt buộc chủ hộ, chặn hộ đã chuyển đi quay lại, cả hộ chuyển đi thì thành viên chuyển theo, ngày trả dạng `YYYY-MM-DD` | PBI-06 / US-13, 14 | TV2 | 2 | ⬜ | Đã báo TV2 trong nhóm chat |
| S1-39 | BE Tách hộ + Đổi chủ hộ + Unit Test | PBI-07 / US-15, 16 | TV2 | 2 | ⬜ | |
| S1-40 | BE Nhân khẩu + Lịch sử biến động + Unit Test | PBI-08 / US-17 → 21 | TV2 | 2 | ⬜ | |
| S1-41 | BE Tạm trú/Tạm vắng + Xuất dữ liệu cơ quan chức năng + Unit Test | PBI-09 / US-22 → 24 | TV2 | 3 | ⬜ | |
| S1-42 | FE `ApartmentListPage` | PBI-05 / US-10, 11 | TV5 | 2 | ⬜ | Service đã có ở nhánh `feat/fe-residents-stats-setup` |
| S1-43 | FE `HouseholdListPage` + `HouseholdDetailPage` (tách hộ, đổi chủ hộ) | PBI-06, 07 / US-12 → 16 | TV5 | 2 | ⬜ | |
| S1-44 | FE `ResidentListPage` + `ResidentHistoryPage` | PBI-08 / US-17 → 21 | TV5 | 2 | ⬜ | Khi chuyển đi phải gửi `changeType`, `changeDate`, `note` |
| S1-45 | FE `TemporaryResidencePage` + `AuthorityExportPage` | PBI-09 / US-22 → 24 | TV5 | 3–4 | ⬜ | |
| S1-46 | Vitest cho 6 màn hình Cư dân | PBI-05 → 09 | TV5 | 4 | ⬜ | |
| S1-47 | Supertest IT: Cư dân (17 API) | PBI-05 → 09 | TV6 | 3 | ⬜ | |

### 3.4. EP-03 + EP-04 — Khoản thu, Kỳ thu, Thu phí & Hủy phiếu (34 điểm)

| ID | Việc | PBI / US | Người | Tuần | Trạng thái | Ghi chú |
|---|---|---|---|:---:|:---:|---|
| S1-48 | Các Strategy tính phí (`AreaBasedFeeStrategy`...) + Unit Test | PBI-10, 12 | TV3 | 1 | ✅ | PR #5 |
| S1-49 | BE Khoản thu (4 API) + Quỹ tự nguyện (2 API) + Unit Test | PBI-10, 11 / US-25 → 29 | TV3 | 2 | 🔄 | Nhánh `feat/be-fee-types-api`, chưa merge |
| S1-50 | BE Kỳ thu + Hóa đơn: tạo, phát hành, chốt sổ, xem + Unit Test | PBI-12 / US-30 → 33 | TV3 | 2 | ⬜ | |
| S1-51 | BE Thu phí: transaction, `Idempotency-Key`, biên lai, lịch sử nộp + `InvoiceStatusObserver` + Unit Test | PBI-13 / US-34 → 38 | TV3 | 3 | ⬜ | Chờ chốt câu hỏi 1, 2, 3 ở mục 6 |
| S1-52 | BE Hủy phiếu + Unit Test | PBI-14 / US-39, 40 | TV3 | 3 | ⬜ | |
| S1-53 | FE `FeeTypeListPage`, `FeeRateHistoryPage`, `VoluntaryCampaignPage` | PBI-10, 11 / US-25 → 29 | TV4 | 3 | ⬜ | |
| S1-54 | FE `BillingPeriodListPage`, `BillingPeriodDetailPage`, `InvoiceDetailPage` | PBI-12 / US-30 → 33 | TV4 | 3 | ⬜ | |
| S1-55 | FE `PaymentCollectionPage`, `ReceiptPrintPage`, `PaymentHistoryPage` | PBI-13 / US-34 → 38 | TV4 | 3 | ⬜ | Sinh `Idempotency-Key` mỗi lần mở form |
| S1-56 | FE `VoidPaymentPage` | PBI-14 / US-39, 40 | TV4 | 3 | ⬜ | |
| S1-57 | Vitest cho các màn hình Tài chính | PBI-10 → 14 | TV4 | 4 | ⬜ | |
| S1-58 | Supertest IT: Khoản thu + Kỳ thu + Thu phí + Hủy phiếu | PBI-10 → 14 | TV6 | 3 | ⬜ | Gồm test gửi trùng và test hoàn nguyên công nợ |

### 3.5. EP-05 — Dashboard, Công nợ & Báo cáo (16 điểm)

| ID | Việc | PBI / US | Người | Tuần | Trạng thái | Ghi chú |
|---|---|---|---|:---:|:---:|---|
| S1-59 | BE Dashboard + Thống kê theo kỳ và theo quỹ + Unit Test | PBI-15 / US-41, 42 | TV2 | 3 | ⬜ | Cần dữ liệu thu phí của TV3 |
| S1-60 | BE Tra cứu công nợ + Xuất Excel/CSV (`IReportExportStrategy`) + Unit Test | PBI-16 / US-43 → 45 | TV2 | 3 | ⬜ | Sổ quỹ theo mẫu Hình 1-1 |
| S1-61 | FE `DashboardPage` (KPI + biểu đồ Recharts) | PBI-15 / US-41, 42 | TV5 | 3 | 🔄 | `recharts` và `statsService` ở nhánh `feat/fe-residents-stats-setup` |
| S1-62 | FE `DebtLookupPage` + `ReportExportPage` | PBI-16 / US-43 → 45 | TV5 | 3 | ⬜ | |
| S1-63 | Supertest IT: Thống kê + Xuất báo cáo | PBI-15, 16 | TV6 | 4 | ⬜ | |

### 3.6. Đóng Sprint (Tuần 4)

| ID | Việc | Người | Trạng thái |
|---|---|---|:---:|
| S1-64 | Deploy Backend lên Render + database Supabase, cấu hình CORS và cookie cho production | TV1 | ⬜ |
| S1-65 | Deploy Frontend lên Vercel, nối Backend production | TV4 | ⬜ |
| S1-66 | Chạy E2E v1 trên bản live: cấp tài khoản → tạo hộ, nhân khẩu → tạm vắng; tạo kỳ thu → thu tiền → xuất sổ | TV6 | ⬜ |
| S1-67 | Manual Test Cases v1 + Regression Checklist v1 | TV6 | ⬜ |
| S1-68 | 4 báo cáo kiểm thử Sprint 1: Test Execution, Bug, Evidence, Regression | TV6 | ⬜ |
| S1-69 | Sprint Review + Retrospective, cập nhật Product Backlog cho Sprint 2 | Cả nhóm | ⬜ |

### 3.7. Cập nhật trạng thái ngày 21/12/2026

Các bảng 3.1 → 3.6 giữ số liệu ngày 18/12. Bảng này ghi các thay đổi đến 21/12, theo PR trên GitHub và góp ý của TV4, TV5 ở PR #30. Phần chỉ mới làm trên máy cá nhân, chưa lên nhánh chung, giữ trạng thái cũ và chỉ ghi chú tiến độ.

| ID | Trạng thái mới | Ghi chú |
|---|:---:|---|
| S1-03 | ✅ | Seed có thêm dữ liệu tài chính và dữ liệu v2 (PR #27) |
| S1-08 | ✅ | Khung, Sidebar theo vai trò, tự refresh và giữ phiên khi F5 (PR #14, #24, #26) |
| S1-09 | 🔄 | Phần bật MSW khi chạy dev ở PR #37. Chỉ tính xong khi chạy được từ bản cài mới |
| S1-10 | 🔄 | Bảng và trạng thái hiển thị ở PR #31, hộp thoại và biểu mẫu ở PR #34 |
| S1-12 | 🔄 | PR #30, đang sửa theo góp ý |
| S1-14 | ✅ | PR #16 |
| S1-15 | 🔄 | Contract và mock 23 API ở nhánh `docs/api-contract-v1-billing`, chờ TV4 duyệt. Khớp code Khoản thu, Kỳ thu, Thu phí của TV3 (PR #15, #19, #33) và Thống kê của TV2 (PR #38) |
| S1-16, S1-17 | 🔄 | Nhánh `test/test-plan-rbac`, mở PR sau S1-15. Ma trận RBAC đã đối chiếu với `requireRole` của mọi route hiện có |
| S1-18 | 🔄 | Nhánh `test/it-auth-users-audit`, chạy trên database `bluemoon_test` riêng, chờ TV1 duyệt |
| S1-19 | ⬜ | TV4 có bản nháp màn Thu phí trên máy |
| S1-22 | 🔄 | `erd.md` cập nhật ở PR #17, có ảnh ERD v2 ở PR #27 |
| S1-23 | ✅ | PR #17 |
| S1-28 | ✅ | PR #17 |
| S1-29 | 🔄 | Đã có trang đăng nhập cơ bản |
| S1-30 | ✅ | PR #26 |
| S1-31 → S1-34 | ⬜ | TV4 có bản chạy với Mock trên máy, dự kiến gửi lần lượt từ 21/12 |
| S1-35 | 🔄 | Cùng nhánh S1-18: 87 ca Integration Test qua. Phát hiện BUG-IT-01: đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị trả 401 (TV1) |
| S1-39 | ✅ | PR #21, merge ngày 20/12 |
| S1-40 | ✅ | PR #22 |
| S1-41 | ✅ | PR #29 |
| S1-42 | ✅ | PR #18 |
| S1-43 | ✅ | PR #18, #20 |
| S1-44 | ✅ | PR #23 |
| S1-45 | 🔄 | `TemporaryResidencePage` đã merge (PR #25). `AuthorityExportPage` ở PR #36 |
| S1-49 | ✅ | PR #15 |
| S1-50 | ✅ | PR #19, kèm `InvoiceStatusObserver` |
| S1-51, S1-52 | ✅ | PR #33. Chạy thử với Backend thật thấy 2 chỗ lệch contract, đã báo TV3: lịch sử nộp của hộ trả object thay vì mảng (tab lịch sử nộp phí của `HouseholdDetailPage` sẽ trống), phản hồi sau khi thu trả `paidAmount` trước khi cộng khoản vừa thu |
| S1-53, S1-54, S1-56 | ⬜ | TV4 dự kiến làm 22–23/12 |
| S1-55, S1-57 | 🔄 | Hook chống gửi trùng và 12 test đã merge (PR #28), chưa có màn hình. Backend Thu phí đã có (PR #33) |
| S1-59 | 🔄 | PR #38 (Dashboard, theo kỳ, theo quỹ) |
| S1-60 | 🔄 | Tra cứu công nợ có ở PR #38, xuất Excel/CSV chưa làm |
| S1-61 | 🔄 | KPI và biểu đồ ở PR #36 |
| S1-62 | ⬜ | |

---

## 4. Kế hoạch theo tuần

| Tuần | Mốc cần đạt | Việc chính |
|---|---|---|
| **1** | Chốt contract đợt 1 + 2, có Backlog và User Stories | S1-01 → S1-06, S1-11 → S1-14, S1-48 |
| **2** | Backend Auth và Cư dân xong, Frontend làm trên Mock, có Test Plan | S1-08 → S1-10, S1-15 → S1-18, S1-26 → S1-44, S1-49, S1-50 |
| **3** | Backend Thu phí, Tạm trú, Thống kê xong; Frontend nối API thật | S1-07, S1-41, S1-45, S1-47, S1-51 → S1-62 |
| **4** | Deploy live, chạy E2E, đóng Sprint | S1-22, S1-24, S1-25, S1-46, S1-57, S1-63 → S1-69 |

---

## 5. Theo dõi tiến độ (Burndown)

Cập nhật mỗi cuối tuần. Một PBI chỉ được tính là xong khi thỏa Definition of Done, tức là có cả Backend, Frontend và Integration Test chạy xanh.

| Thời điểm | Điểm còn lại | PBI xong | Ghi chú |
|---|---:|---:|---|
| Bắt đầu Sprint | 97 | 0 / 16 | |
| 18/12/2026 | 97 | 0 / 16 | Backend đã xong phần lõi của PBI-01, 02, 03, 05, 06 nhưng chưa có Frontend và Integration Test |
| 20/12/2026 | 97 | 0 / 16 | Backend xong thêm PBI-04, 10, 11, 12. Frontend xong màn Căn hộ, Hộ khẩu, Nhân khẩu, Tạm trú. Chưa PBI nào có Integration Test |
| Cuối Tuần 1 | | | |
| Cuối Tuần 2 | | | |
| Cuối Tuần 3 | | | |
| Cuối Tuần 4 | 0 | 16 / 16 | Mục tiêu |

---

## 6. Rủi ro và vấn đề cần xử lý

| # | Vấn đề | Ảnh hưởng | Người xử lý | Hướng xử lý |
|---|---|---|---|---|
| 1 | ~~Chưa chốt cách chia tiền nộp một phần vào các dòng phí~~ | Đã rõ ngày 20/12 | TV1, TV3 | Schema gắn phiếu thu với cả hóa đơn, không cần chia theo dòng phí |
| 2 | ~~Chưa chốt khi gửi trùng `Idempotency-Key` thì trả phiếu cũ hay `409`~~ | Đã chốt ngày 21/12 | TV3 | Theo code PR #33: cùng nội dung trả phiếu cũ, khác nội dung trả `409 IDEMPOTENCY_KEY_CONFLICT` |
| 3 | ~~Chưa rõ kỳ đã chốt sổ có còn thu tiền nợ không~~ | Đã chốt ngày 21/12 | TV3 | Theo code PR #33: vẫn thu và hủy phiếu được, chốt sổ chỉ chặn phát hành |
| 4 | Frontend chưa bật MSW, nên chưa dùng được Mock để làm song song | TV4, TV5 phải chờ Backend | TV4 | Làm S1-09 ngay đầu Tuần 2 |
| 5 | CI chưa có PostgreSQL | Integration Test chưa chạy tự động được trên PR | TV1 | Làm S1-07 trước Tuần 3 |
| 6 | Code Hộ khẩu viết trước contract, còn 3 chỗ lệch | Frontend dùng Mock sẽ lỗi khi nối API thật | TV2 | S1-38 |
| 7 | BE Tài chính viết trước contract đợt 3 | Có thể lệch như Hộ khẩu | TV6, TV3 | Ngày 21/12 đã chỉnh contract theo code PR #15, #19, #33 và chạy thử với Backend thật. Còn 2 chỗ lệch ở Thu phí do TV3 sửa (xem S1-51 ở mục 3.7) |
| 8 | JWT còn khóa mặc định `dev-access-secret` khi thiếu biến môi trường | Lỗ hổng bảo mật nếu deploy thiếu cấu hình | TV1 | Bắt buộc có biến môi trường ở production, thiếu thì không khởi động server |
| 9 | Cookie đăng nhập có thể không hoạt động khi Frontend (Vercel) và Backend (Render) khác domain | Bản live không đăng nhập được hoặc mất phiên khi F5 | TV4, TV1 | Kiểm thử cookie `SameSite`, `Secure` và CORS trên môi trường triển khai (S1-64, S1-65) |
| 10 | SRS cho sửa căn hộ nhưng chưa có API | Nhập sai diện tích thì tính sai phí | TV2 | Quyết định có thêm `PATCH /api/apartments/:id` không |
| 11 | Tổng số API ghi khác nhau: 59, 61, 62 | Test Plan không biết phủ bao nhiêu API | TV1 | Chốt một con số và sửa lại tài liệu |
| 12 | Product Backlog PBI-01 ghi sai mã lỗi khi đăng nhập bằng tài khoản bị khóa, `ARCHITECTURE.md` ghi `403 ACCOUNT_DISABLED` | Test sẽ kiểm tra sai | TV5, TV1 | TV5 đang sửa Backlog. TV1 sửa `ARCHITECTURE.md` thành `401` theo contract và code |
| 13 | Kế toán cần xem lịch sử đơn giá (US-27) nhưng `GET /api/audit-logs` chỉ cho `ADMIN` | Kế toán bị `403` ở `FeeRateHistoryPage` | TV1, TV3 | Chốt có thêm API lịch sử đơn giá theo khoản thu cho `ADMIN`, `ACCOUNTANT` không |

---

## 7. Họp Sprint

| Buổi | Thời điểm | Nội dung | Kết quả |
|---|---|---|---|
| Sprint Planning | Đầu Tuần 1 (15/12/2026) | Chốt phạm vi 16 PBI, phân công | |
| Họp tiến độ | Cuối mỗi tuần | Cập nhật bảng Burndown, gỡ việc bị chặn | |
| Sprint Review | Cuối Tuần 4 (20/12/2026) | Demo v1.0 trên bản live | Việc v1 chưa xong chuyển sang Sprint 2 |
| Retrospective | Cuối Tuần 4 (20/12/2026) | Điều làm tốt, điều cần sửa cho Sprint 2 | |
