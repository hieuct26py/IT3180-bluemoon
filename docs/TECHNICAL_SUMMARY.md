# BlueMoon — Báo cáo Tổng hợp Kỹ thuật, Commits & PRs (Checklist 13)

Tài liệu tổng hợp toàn bộ số liệu kỹ thuật thực tế trích xuất từ kho mã nguồn GitHub phục vụ điền hai sheet **`Commits & PRs`** và **`Thành viên & Đóng góp`** (Checklist mục 13 — phối hợp **TV1** & **TV6**).

---

## 1. Thông tin Snapshot & Phương pháp trích xuất

- **Repository:** `https://github.com/hieuct26py/IT3180-bluemoon`
- **Nhánh trích xuất:** `origin/main`
- **Commit snapshot:** `6e1e3ef` (`2026-12-24` — đã merge đầy đủ PR `#1`–`#92`, gồm các PR QA `#74`–`#77`, `#79`, `#87`, `#92` và 4 PR sửa 8 lỗi `#88`–`#91`)
- **Nguyên tắc minh bạch:**
  - Mọi số liệu ở Mục 2, Mục 3 và Mục 4 được trích xuất trực tiếp từ `git log`, `git shortlog` và cây mã nguồn trên `origin/main` tại thời điểm `6e1e3ef`.
  - Mục 5 liệt kê rõ các nhánh PR còn đang mở trên `origin` (`#93`, `#94` và PR #12) tại thời điểm snapshot, kèm bộ lệnh PowerShell/Git để **TV1 & TV6** chạy cập nhật lại lần cuối sau khi tất cả PR hoàn tất merge.

---

## 2. Tổng hợp Chỉ số Kỹ thuật Toàn Dự án

| Hạng mục | Kế hoạch | Thực tế trên `origin/main` (`6e1e3ef`) | Ghi chú đối chiếu |
|---|---:|---:|---|
| **Database (PostgreSQL + Prisma)** | 15 bảng 3NF | **15 bảng + 15 enums + 3 migrations** | `20261215105454_init`, `20261222120000_unique_active_vehicle_license_plate`, `20261223094357_tune_composite_indexes` |
| **Backend REST API** | 59 endpoints | **18 route modules / 62 route handlers** | Gồm **59** endpoints nghiệp vụ (TV1: 11, TV2: 28, TV3: 20) + `GET /api/health` (1) + `GET /api/households/:id` & `GET /api/residents/:id` (2) |
| **Frontend UI (`frontend/src/pages/`)** | 27 màn hình | **29 file page trên `main`** | **28** màn nghiệp vụ (TV4: `14` màn gồm `FeeRateHistoryPage.tsx`; TV5: `14` màn) + `ModulePlaceholderPage.jsx` — đạt 100% kế hoạch 27 màn hình |
| **Kiểm thử tự động (Automated Tests)** | ~91–109 files | **104 files / 1.041 test cases (100% Pass)** | BE Unit: **55** files (**320** ca); BE IT: **11** files (**427** ca); FE Vitest: **34** files (**289** ca); Playwright E2E: **4** files (**5** luồng) |
| **Design Patterns** | 5 patterns | **5/5 patterns đã cài đặt** | Singleton, MVC 4 tầng, Repository (15 cặp), Strategy (6 concrete), Observer (2 observers) |
| **PR Merged & Commits trên `main`** | 68–92 PRs | **79 PRs / 231 non-merge commits** | Tổng `331` commits (tính cả merge commits); thành `80` PRs sau khi merge PR #12 |

### 2.1. Chi tiết 18 Route Modules Backend (`backend/src/routes/`)

| Nhóm / Module | File route | Số handler | Thành viên phụ trách |
|---|---|---:|---|
| Auth | `auth.routes.js` | 5 | TV1 |
| Users & Profile | `user.routes.js` | 5 | TV1 |
| Audit Logs | `auditLog.routes.js` | 1 | TV1 |
| Health Check | `health.routes.js` | 1 | TV2 |
| Apartments | `apartment.routes.js` | 2 | TV2 |
| Households | `household.routes.js` | 7 | TV2 |
| Residents & History | `resident.routes.js` | 5 | TV2 |
| Temporary Residences | `temporaryResidence.routes.js` | 3 | TV2 |
| Authority Export | `authorityExport.routes.js` | 1 | TV2 |
| Vehicles (v2.0) | `vehicle.routes.js` | 4 | TV2 |
| Stats & Dashboard | `stats.routes.js` | 5 | TV2 |
| Reports Export | `report.routes.js` | 3 | TV2 |
| Fee Types | `feeType.routes.js` | 4 | TV3 |
| Voluntary Campaigns | `voluntaryCampaign.routes.js` | 2 | TV3 |
| Billing Periods | `billingPeriod.routes.js` | 5 | TV3 |
| Invoices | `invoice.routes.js` | 2 | TV3 |
| Payments & Void | `payment.routes.js` | 4 | TV3 |
| Utilities Import (v2.0) | `utility.routes.js` | 3 | TV3 |
| **Tổng** | **18 files** | **62** | **TV1 (11) + TV2 (31 gồm health & detail) + TV3 (20)** |

### 2.2. Thống kê Kiểm thử Tự động trên `origin/main` (Đã chạy kiểm chứng 24/12/2026)

| Loại kiểm thử | Số file | Số test cases (Pass) | Phân bổ chi tiết |
|---|---:|---:|---|
| **BE Jest Unit Test** | **55** | **320 / 320** | **TV1 (15):** `auditLogs/` (1), `auth/` (2), `events/` (3), `lib/` (2), `middlewares/` (5), `users/` (2).<br>**TV2 (20):** `health/` (1), `households/` (6), `middlewares/corsConfig` (1), `reports/` (3), `residents/` (4), `stats/` (3), `vehicles/` (2).<br>**TV3 (19):** `billing/` (15), `events/invoiceStatusObserver` (1), `feeStrategy` (1), `patterns/` (2).<br>**TV6 (1):** `integrationSetup/loadEnv.test.js`. |
| **BE Supertest Integration (PostgreSQL)** | **11** | **427 / 427** | **TV6:** `auth`, `auth-password`, `auth-rate-limit`, `users`, `auditLogs`, `residency`, `finance`, `statsReports`, `v2`, `rbac`, `performance` (`0` `test.failing` còn lại). |
| **FE Vitest + RTL** | **34** | **289 / 289** | **TV4 (19):** `App`, `Layout`, `SessionRestore`, `apiClient`, `auth/*` (3), `billing/*` (1), `finance/*` (7, gồm `Collection.test.jsx`, `History.test.jsx`, `ReceiptPrint.test.jsx`), `ui/*` (4).<br>**TV5 (15):** `services`, `residents/*` (7), `stats/*` (3), `v2/*` (4). |
| **Playwright E2E (`http://localhost:5173`)** | **4** | **5 / 5** | **TV6:** `E2E-01` (Cư dân), `E2E-02` (Kỳ thu/Thu phí/Hủy/Dashboard), `E2E-03` (Gửi xe), `E2E-04` (Thu hộ/Đối soát), `E2E-04b` (`PAID` sau thu đủ — `0` `test.fail()`). |
| **Tổng trên `main`** | **104** | **1.041 / 1.041** | **100% Pass** (cộng thêm **133** ca kiểm thử thủ công trong `tests/manual/MANUAL_TEST_CASES.md`). |

### 2.3. Đối chiếu 5 Design Patterns trong mã nguồn `backend/src/`

1. **Singleton:** `backend/src/lib/prisma.js` (`PrismaService.getInstance()`), `backend/src/events/DomainEventBus.js` (`DomainEventBus.getInstance()`).
2. **MVC Architecture:** `Routes` → `Controllers` → `Services` → `Repositories` + Prisma (`backend/src/`); `Pages/Components` ↔ `Hooks/Context` ↔ `Services` (`frontend/src/`).
3. **Repository:** 15 cặp `backend/src/repositories/interfaces/I*.js` & `backend/src/repositories/prisma/Prisma*.js`.
4. **Strategy:** Tính phí `backend/src/patterns/strategies/fee/` (`AreaBasedFeeStrategy`, `VoluntaryFeeStrategy`, `ParkingFeeStrategy`, `UtilityImportFeeStrategy`) và Xuất báo cáo `backend/src/patterns/strategies/export/` (`ExcelExportStrategy`, `CsvExportStrategy`).
5. **Observer:** `backend/src/events/DomainEventBus.js` phát 14 `DOMAIN_EVENTS` tới 2 Concrete Observers: `AuditLogObserver` (`backend/src/events/observers/AuditLogObserver.js`) và `InvoiceStatusObserver` (`backend/src/events/observers/InvoiceStatusObserver.js`).

---

## 3. Bảng Tổng hợp cho Sheet `Thành viên & Đóng góp`

| Thành viên | Tài khoản Git / Author | Vai trò | PR Merged (`main`) | Non-merge Commits (`main`) | API | Màn UI | Bảng DB | File Test (`main`) | Tài liệu / UML / Vận hành trọng tâm |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| **TV1** | `hieuct26py` (`Nguyen Cong Hieu`) | BE Lead (Platform, Security & DB) | **14** *(15 sau PR #12)* | **47** *(52 sau PR #12)* | **11** | 0 | **15** (+3 migrations, `seed.js`, `resetSeed.js`) | **15** (BE Unit) | `erd.md` + `erd-v1.png` + `erd-v2.png`, `component-diagram.md/.png`, `ARCHITECTURE.md`, `DB_RUNBOOK.md`, `TECHNICAL_SUMMARY.md` |
| **TV2** | `AgentPengin` | BE Dev 2 (Cư dân, Stats & CI/CD) | **14** | **43** | **28** *(+3 health/detail)* | 0 | 0 *(review 15 bảng + 1 migration vehicle)* | **20** (BE Unit) | GitHub Actions CI, Render + Supabase deploy, `deployment-diagram.md/.png`, `PRODUCT_VISION.md`, `SRS.md`, `README.md` |
| **TV3** | `minxtun` | BE Dev 3 (Tài chính & Thu phí) | **6** | **23** | **20** | 0 | 0 *(review 6 bảng Tài chính)* | **19** (BE Unit) | `class-diagram.md`, `sequence-diagrams.md`, `DESIGN_PATTERNS.md` |
| **TV4** | `Đinh Thành Đạt` | FE Lead (Platform, Auth & Tài chính UI) | **18** | **30** | 0 | **14** *(đủ 13 màn kế hoạch + `FeeRateHistoryPage.tsx`, 100% đã merge trên `main`)* | 0 | **19** (FE Vitest) | FE Platform/UI Kit, Vercel deploy, `use-cases.md`, `docs/wireframes/` (14 SVG + `README.md`), `docs/slides/BlueMoon-Thu-phi-TV4.pptx` |
| **TV5** | `Nolan0801` (`Phung Danh Chi Vi`) | FE Dev 2 (Cư dân, Stats & v2 UI) | **14** | **51** | 0 | **14** (+ Responsive) | 0 | **15** (FE Vitest) | `activity-diagrams.md`, `PRODUCT_BACKLOG.md`, hỗ trợ Slide |
| **TV6** | `bachdeptrai190706` | QA Automation & PM | **13** | **37** | 0 | 0 | 0 | **16** (1 BE Unit + 11 BE IT + 4 E2E) | `openapi.yaml`, `bluemoon.postman_collection.json`, `USER_STORIES.md`, `SPRINT1_BACKLOG.md`, `SPRINT2_BACKLOG.md`, `tests/TEST_PLAN.md`, 133 Manual Cases, Báo cáo QA |
| **Tổng** | **6 thành viên** | **3 BE – 2 FE – 1 QA** | **79** *(80 sau PR #12)* | **231** *(236 sau PR #12)* | **59** *(62 handlers)* | **28 màn nghiệp vụ** *(29 files trên `main`)* | **15** | **104** *(1.041 ca tự động — 100% Pass)* | Hoàn thiện đồng bộ tài liệu & sản phẩm nghiệm thu |

> [!NOTE]
> - Tổng `47` non-merge commits của `hieuct26py` trên `origin/main` (`6e1e3ef`) gồm `46` commits từ `hieuct26.py@gmail.com` (kể cả 4 PR `#88`–`#91` sửa 8 bug) và `1` commit sửa web qua GitHub (`62280636+hieuct26py@users.noreply.github.com`).
> - PR `#12` (`feat/be-users-management-rbac`) của TV1 gộp cả phần **Auth Dual-Token** (`feat/be-auth-dual-token-security`) và **Users RBAC** (`7` commits). Tổng số PR của TV1 tại snapshot `6e1e3ef` là `14` PRs (`15` PRs sau khi merge PR #12).

---

## 4. Bảng Chi tiết cho Sheet `Commits & PRs` (79 PRs đã merge trên `origin/main`)

| STT | PR # | Ngày merge | Tác giả chính | Nhánh | Số commits | Merge Commit | Phạm vi / Mô tả ngắn |
|---:|---:|---|---|---|---:|---|---|
| 1 | #1 | 2026-12-15 | `hieuct26py` (TV1) | `chore/be-platform-lint-core` | 3 | `7394d70` | ESLint/Prettier, errorHandler Prisma, validateRequest |
| 2 | #3 | 2026-12-16 | `hieuct26py` (TV1) | `feat/be-database-schema-15-tables` | 3 | `00efb88` | Schema 15 bảng 3NF, baseline migration, seed v1, ERD v1 |
| 3 | #2 | 2026-12-16 | `AgentPengin` (TV2) | `docs/product-vision-srs` | 2 | `8c4a728` | Product Vision & SRS v1 |
| 4 | #5 | 2026-12-16 | `minxtun` (TV3) | `feat/be-fee-strategies` | 3 | `d9bd189` | IFeeCalculationStrategy & FeeCalculator |
| 5 | #6 | 2026-12-16 | `AgentPengin` (TV2) | `chore/ci-lint-health-readiness` | 3 | `9298334` | GitHub Actions CI & `/api/health` |
| 6 | #4 | 2026-12-17 | `hieuct26py` (TV1) | `feat/be-eventbus-audit-observer` | 3 | `efdbb5b` | DomainEventBus Singleton & AuditLogObserver |
| 7 | #8 | 2026-12-17 | `hieuct26py` (TV1) | `feat/be-auth-repositories-token` | 3 | `3ed6d96` | Auth/User/Audit Repositories & Dual-Token JWT/SHA-256 |
| 8 | #10 | 2026-12-17 | `AgentPengin` (TV2) | `feat/be-apartments-crud` | 3 | `ce90fed` | API Căn hộ CRUD + Unit Tests |
| 9 | #12 | 2026-12-18 | `hieuct26py` (TV1) | `feat/be-users-management-rbac` | 7 | `6da8f0c` | Dual-Token Auth + Soft-Disable + Users RBAC APIs |
| 10 | #9 | 2026-12-18 | `Nolan0801` (TV5) | `docs/tv5-plan-backlog-uml` | 3 | `62d71b2` | Product Backlog & Activity Diagrams |
| 11 | #13 | 2026-12-18 | `AgentPengin` (TV2) | `feat/be-households-crud` | 3 | `e91b861` | API Hộ khẩu CRUD + Unit Tests |
| 12 | #7 | 2026-12-18 | `bachdeptrai190706` (TV6) | `docs/api-contract-v1` | 2 | `fb614de` | OpenAPI v1 nền & Postman Collection |
| 13 | #16 | 2026-12-18 | `bachdeptrai190706` (TV6) | `docs/api-contract-v1-residents` | 4 | `55bec8f` | OpenAPI contract phân hệ Cư dân |
| 14 | #14 | 2026-12-18 | `Nolan0801` (TV5) | `feat/fe-residents-stats-setup` | 3 | `0d15fb0` | Khung FE phân hệ Cư dân & Thống kê |
| 15 | #15 | 2026-12-19 | `minxtun` (TV3) | `feat/be-fee-types-api` | 4 | `c29b788` | API Khoản thu & Quỹ tự nguyện |
| 16 | #18 | 2026-12-19 | `Nolan0801` (TV5) | `feat/fe-apartments-households` | 3 | `b147208` | UI Căn hộ & Danh sách Hộ khẩu |
| 17 | #17 | 2026-12-19 | `hieuct26py` (TV1) | `feat/be-audit-logs-and-component-diagram` | 3 | `52c0451` | API Audit Logs, ARCHITECTURE.md & Component Diagram |
| 18 | #20 | 2026-12-19 | `Nolan0801` (TV5) | `feat/fe-household-detail` | 3 | `208c118` | UI Chi tiết hộ, Tách hộ, Đổi chủ hộ |
| 19 | #24 | 2026-12-19 | `Đinh Thành Đạt` (TV4) | `feat/fe-auth-platform` | 1 | `84674b8` | Khung FE Platform, Axios client & AuthContext |
| 20 | #19 | 2026-12-19 | `minxtun` (TV3) | `feat/be-billing-periods-observer` | 4 | `a0f10dd` | API Kỳ thu, Hóa đơn & InvoiceStatusObserver |
| 21 | #25 | 2026-12-20 | `Nolan0801` (TV5) | `feat/fe-temporary-residence` | 5 | `f0f71b3` | UI Tạm trú / Tạm vắng |
| 22 | #23 | 2026-12-20 | `Nolan0801` (TV5) | `feat/fe-residents-history` | 5 | `9907fa0` | UI Nhân khẩu & Lịch sử biến động |
| 23 | #26 | 2026-12-20 | `Đinh Thành Đạt` (TV4) | `feat/fe-session-restore` | 1 | `4c3ba46` | Tự động khôi phục phiên & refresh token FE |
| 24 | #28 | 2026-12-20 | `Đinh Thành Đạt` (TV4) | `feat/fe-payment-idempotency` | 1 | `6a9444d` | Helper gắn Idempotency-Key thu tiền FE |
| 25 | #27 | 2026-12-20 | `hieuct26py` (TV1) | `feat/be-database-seed-v2-and-erd` | 3 | `6c82828` | Seed v2 (`Vehicle`, `UtilityBill`), `resetSeed.js` & ERD v2 |
| 26 | #21 | 2026-12-20 | `AgentPengin` (TV2) | `feat/be-households-split-head` | 3 | `f87e4f1` | API Tách hộ & Đổi chủ hộ trong Transaction |
| 27 | #22 | 2026-12-20 | `AgentPengin` (TV2) | `feat/be-residents-history` | 3 | `af47647` | API Nhân khẩu & Lịch sử biến động |
| 28 | #29 | 2026-12-20 | `AgentPengin` (TV2) | `feat/be-temporary-residences` | 3 | `d7e868f` | API Tạm trú/Tạm vắng & Xuất cơ quan chức năng |
| 29 | #32 | 2026-12-20 | `Nolan0801` (TV5) | `docs/sync-product-backlog` | 2 | `bbb0579` | Đồng bộ Product Backlog v1 + v2 |
| 30 | #33 | 2026-12-20 | `minxtun` (TV3) | `feat/be-payments-core` | 4 | `8009459` | API Thu phí, Biên lai & Hủy phiếu Transaction |
| 31 | #35 | 2026-12-21 | `Nolan0801` (TV5) | `fix/fe-split-household-apartments` | 1 | `0aaa0ac` | Fix luồng tách hộ & đồng bộ căn hộ FE |
| 32 | #36 | 2026-12-21 | `Nolan0801` (TV5) | `feat/fe-dashboard-authority-export` | 7 | `5550676` | UI Dashboard KPI & Xuất cơ quan chức năng |
| 33 | #30 | 2026-12-21 | `bachdeptrai190706` (TV6) | `docs/user-stories-sprint1` | 5 | `26feccc` | User Stories & Sprint 1 Backlog |
| 34 | #31 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-shared-ui` | 1 | `e5bfb69` | Shared UI Kit (DataTable, Modal, Form, Badge) |
| 35 | #42 | 2026-12-21 | `Nolan0801` (TV5) | `fix/fe-apartments-households-polish` | 1 | `89fac95` | Polish UX màn hình Căn hộ & Hộ khẩu |
| 36 | #39 | 2026-12-21 | `bachdeptrai190706` (TV6) | `docs/api-contract-v1-billing` | 2 | `1047809` | OpenAPI contract phân hệ Tài chính v1 |
| 37 | #40 | 2026-12-21 | `bachdeptrai190706` (TV6) | `test/test-plan-rbac` | 3 | `e35ab6e` | Test Plan & Ma trận RBAC (`tests/TEST_PLAN.md`) |
| 38 | #47 | 2026-12-21 | `Nolan0801` (TV5) | `feat/fe-debt-lookup-reports` | 5 | `29149f9` | UI Tra cứu công nợ & Xuất báo cáo Excel/CSV |
| 39 | #34 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-ui-forms` | 2 | `01dc35a` | Form components & validation helpers FE |
| 40 | #37 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-navigation-msw` | 1 | `b911902` | Navigation layout, RBAC routes & MSW setup |
| 41 | #44 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-finance-api` | 1 | `d5de65c` | API client services cho phân hệ Tài chính |
| 42 | #45 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-use-cases` | 1 | `fd2d3ea` | Sơ đồ Use Case (`docs/diagrams/use-cases.md`) |
| 43 | #48 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-login-profile` | 1 | `041ceda` | UI Đăng nhập, Hồ sơ & Đổi mật khẩu |
| 44 | #49 | 2026-12-21 | `Đinh Thành Đạt` (TV4) | `feat/fe-admin-users-audit` | 1 | `39b0c4a` | UI Quản lý tài khoản BQT & Audit Logs |
| 45 | #50 | 2026-12-21 | `Nolan0801` (TV5) | `fix/fe-dashboard-voluntary-role-guard` | 1 | `17cb517` | Guard phân quyền Dashboard & Quỹ tự nguyện |
| 46 | #38 | 2026-12-21 | `AgentPengin` (TV2) | `feat/be-stats-v1` | 3 | `6e95f6c` | API Thống kê v1 & Xuất báo cáo Strategy |
| 47 | #51 | 2026-12-21 | `minxtun` (TV3) | `feat/be-v2-parking-utilities` | 4 | `e80629a` | API v2 Tính phí gửi xe & Import Điện–Nước–Internet |
| 48 | #60 | 2026-12-22 | `Nolan0801` (TV5) | `feat/fe-utilities-responsive-docs` | 5 | `fa0d952` | UI Import/Đối soát Điện–Nước–Internet & Responsive |
| 49 | #61 | 2026-12-22 | `minxtun` (TV3) | `docs/tv3-patterns-uml-tests` | 4 | `0ddfd20` | Class/Sequence Diagrams, `DESIGN_PATTERNS.md` & Unit Tests |
| 50 | #53 | 2026-12-22 | `Đinh Thành Đạt` (TV4) | `feat/fe-fee-types-rates` | 2 | `df5d793` | UI Khoản thu & Cấu hình đơn giá |
| 51 | #58 | 2026-12-22 | `Nolan0801` (TV5) | `feat/fe-vehicles-parking` | 7 | `5c7778e` | UI Phương tiện & Bảng phí gửi xe v2 |
| 52 | #41 | 2026-12-22 | `bachdeptrai190706` (TV6) | `test/it-auth-users-audit` | 1 | `04ea55d` | Supertest Integration Tests Auth/Users/Audit |
| 53 | #62 | 2026-12-22 | `AgentPengin` (TV2) | `feat/be-stats-reports-v2` | 7 | `df3b8e3` | API Thống kê v2 & Xuất đối soát thu hộ |
| 54 | #63 | 2026-12-23 | `AgentPengin` (TV2) | `chore/deploy-render-supabase-config` | 3 | `381b10d` | Cấu hình `render.yaml`, CORS & Supabase pooler |
| 55 | #64 | 2026-12-23 | `AgentPengin` (TV2) | `docs/deployment-diagram-guide` | 2 | `84399d9` | Deployment Diagram & Hướng dẫn triển khai `README.md` |
| 56 | #65 | 2026-12-23 | `AgentPengin` (TV2) | `docs/final-vision-srs-sync` | 2 | `cb39aba` | Đồng bộ Product Vision & SRS bản cuối |
| 57 | #69 | 2026-12-23 | `hieuct26py` (TV1) | `docs/uml-erd-component-final` | 2 | `f5399f0` | Final Component Diagram, ERD v2 & ARCHITECTURE.md |
| 58 | #54 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `feat/fe-billing-periods-invoices` | 2 | `8e8a659` | UI Kỳ thu & Chi tiết hóa đơn |
| 59 | #56 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `feat/fe-fund-campaigns` | 2 | `9be0028` | UI Đợt đóng góp quỹ tự nguyện |
| 60 | #46 | 2026-12-23 | `AgentPengin` (TV2) | `chore/ci-postgres-integration` | 2 | `4bc1099` | Nâng cấp CI chạy PostgreSQL 15 Integration Test |
| 61 | #67 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `feat/fe-release-readiness` | 9 | `ee152e9` | Release readiness FE, SPA routes & kiểm tra Vercel |
| 62 | #52 | 2026-12-23 | `AgentPengin` (TV2) | `feat/be-vehicles-v2` | 4 | `0f707d5` | API Phương tiện gửi xe v2 & Partial Unique Index |
| 63 | #68 | 2026-12-23 | `hieuct26py` (TV1) | `fix/be-security-db-integrity-audit` | 3 | `5c3d883` | Security Audit 59 APIs, chống enumeration & Composite Indexes |
| 64 | #66 | 2026-12-23 | `hieuct26py` (TV1) | `feat/be-security-v2-audit-hardening` | 4 | `fb5c222` | v2 Audit Events, Global Rate Limiter & Security Hardening |
| 65 | #70 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `feat/fe-receipt-print` | 1 | `1caadb8` | UI In biên lai (`ReceiptPrintPage`) & Vitest |
| 66 | #71 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `feat/fe-record-payment` | 1 | `92e8bd8` | UI Thu phí (`PaymentCollectionPage`) & Vitest |
| 67 | #72 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `feat/fe-payment-ledger` | 1 | `1648f2f` | UI Lịch sử nộp phí & Hủy phiếu (`PaymentHistoryPage`, `VoidPaymentPage`) & Vitest |
| 68 | #73 | 2026-12-23 | `Đinh Thành Đạt` (TV4) | `docs/fe-finance-handoff` | 1 | `43692f3` | 14 Wireframes SVG (`docs/wireframes/`) & Slide thuyết trình TV4 |
| 69 | #74 | 2026-12-24 | `bachdeptrai190706` (TV6) | `test/it-env-guard` | 1 | `768e10e` | Guard `DIRECT_URL` trước khi reset DB integration test |
| 70 | #75 | 2026-12-24 | `bachdeptrai190706` (TV6) | `docs/api-contract-v2` | 6 | `8da63e2` | OpenAPI contract v2.0 & Sprint 2 backlog |
| 71 | #76 | 2026-12-24 | `bachdeptrai190706` (TV6) | `test/it-residency-finance-v2` | 6 | `53e2c32` | Integration Tests cư dân, tài chính, thống kê, RBAC, v2 & performance |
| 72 | #77 | 2026-12-24 | `bachdeptrai190706` (TV6) | `docs/manual-test-cases` | 1 | `42a554a` | 133 ca kiểm thử thủ công (`tests/manual/MANUAL_TEST_CASES.md`) |
| 73 | #79 | 2026-12-24 | `bachdeptrai190706` (TV6) | `test/e2e-playwright` | 2 | `42ba0e0` | 4 luồng E2E Playwright + `E2E-04b` |
| 74 | #87 | 2026-12-24 | `bachdeptrai190706` (TV6) | `docs/test-reports` | 3 | `104165b` | Báo cáo kiểm thử (`TEST_EXECUTION_REPORT`, `BUG_REPORT`, `EVIDENCE`) |
| 75 | #88 | 2026-12-24 | `hieuct26py` (TV1) | `fix/be-residency-household-bugs` | 3 | `c88057d` | Sửa 3 bug cư dân/hộ khẩu (`#82`, `#83`, `#84`) + unit tests |
| 76 | #89 | 2026-12-24 | `hieuct26py` (TV1) | `fix/be-finance-billing-utility-bugs` | 3 | `670836b` | Sửa bug thu hộ & thứ tự phát hành (`#80`, `#55`), bật `E2E-04b` |
| 77 | #90 | 2026-12-24 | `hieuct26py` (TV1) | `fix/be-auth-same-second-password-login` | 2 | `f6b24fa` | Sửa bug đăng nhập lại cùng giây sau đổi mật khẩu (`#81`) + `IT-PWD-05` |
| 78 | #91 | 2026-12-24 | `hieuct26py` (TV1) | `fix/be-finance-payment-and-history` | 2 | `ba12a2e` | Sửa bug lịch sử nộp phí hộ & phản hồi `paidAmount` (`#85`, `#86`) |
| 79 | #92 | 2026-12-24 | `bachdeptrai190706` (TV6) | `docs/api-contract-v2` | 7 | `6e1e3ef` | Đồng bộ full IT tests lên `main` & đổi toàn bộ ca `test.failing` thành `test` |
| 80* | PR #12 | *Chờ merge* | `hieuct26py` (TV1) | `docs/final-db-release-and-technical-summary` | 5 | *Pending* | `DB_RUNBOOK.md`, `TECHNICAL_SUMMARY.md`, cập nhật `BUG_REPORT.md`/`e2e/README.md` & `RATE_LIMIT_MAX` |

---

## 5. Nhánh PR đang mở chờ Merge cuối & Lệnh tái trích xuất

Tại thời điểm snapshot `6e1e3ef` (`2026-12-24`), trên `origin` còn các PR sau đang mở chờ review/merge vào `main`:
- **TV1:** `docs/final-db-release-and-technical-summary` (PR #12 — chính PR này).
- **TV6:** PR `#93` (`docs/matrix-to-main`).
- **TV4:** PR `#94` (`feat/fe-invoice-generation-feedback`).

Sau khi tất cả PR còn lại được merge vào `main`, **TV1 & TV6** chạy lại nhanh 3 lệnh PowerShell sau để cập nhật số liệu chốt cuối vào sheet Excel:

```powershell
git fetch origin
git shortlog -sn --no-merges origin/main
git log origin/main --merges --grep="Merge pull request" --format="%h | %ad | %s" --date=short
```

---

## 6. Đối chiếu 15 Đầu mục Checklist Cuối kỳ

| STT | Đầu mục Checklist | Tài liệu / Đường dẫn thực tế trong Repo | Chủ trì | Trạng thái tại `43692f3` |
|---:|---|---|---|---|
| 1 | Product Vision | `docs/PRODUCT_VISION.md`, `docs/SRS.md` | TV2 | Hoàn tất |
| 2 | Product Backlog | `docs/PRODUCT_BACKLOG.md` | TV5 | Hoàn tất |
| 3 | Sprint Backlogs | `docs/sprint-1/SPRINT1_BACKLOG.md`, `docs/sprint-2/SPRINT2_BACKLOG.md` | TV6 | Hoàn tất |
| 4 | User Stories | `docs/USER_STORIES.md` | TV6 | Hoàn tất |
| 5 | Prototype / Wireframe | `docs/wireframes/README.md` + 14 file `.svg` | TV4 | Hoàn tất |
| 6 | 6 loại UML Diagrams | `docs/diagrams/` (`use-cases.md`, `activity-diagrams.md`, `class-diagram.md`, `sequence-diagrams.md`, `component-diagram.md/.png`, `deployment-diagram.md/.png`) | TV1–TV5 | Hoàn tất |
| 7 | Database ERD | `docs/diagrams/erd.md`, `docs/diagrams/erd-v1.png`, `docs/diagrams/erd-v2.png` | TV1 | Hoàn tất |
| 8 | Test (Unit / IT / Vitest / E2E / Plan) | `tests/TEST_PLAN.md`, `backend/tests/`, `frontend/src/__tests__/`, `tests/e2e/` | TV6 + BE/FE | **104 files / 1.041 ca tự động Pass 100%** + 133 Manual Cases |
| 9 | Báo cáo kiểm thử | `tests/reports/TEST_EXECUTION_REPORT.md`, `BUG_REPORT.md`, `EVIDENCE.md` | TV6 | Hoàn tất (8/8 bug đã sửa & đóng) |
| 10 | 5 Design Patterns | `docs/DESIGN_PATTERNS.md`, `docs/ARCHITECTURE.md` | TV3 + TV1 | Hoàn tất |
| 11 | Increment cuối (DB + Account + Deploy) | `docs/DB_RUNBOOK.md`, `README.md`, `render.yaml` | TV2 + TV1 + TV4 | Hoàn tất phần DB/Account ở PR #12 |
| 12 | Hoàn thành US / PBI | `docs/PRODUCT_BACKLOG.md` | TV6 | Theo dõi nghiệm thu cuối |
| 13 | Tổng hợp kỹ thuật (Commits & PRs) | `docs/TECHNICAL_SUMMARY.md` | TV1 + TV6 | Hoàn tất đồng bộ `#1`–`#92` ở PR #12 |
| 14 | Slide trình bày | `docs/slides/BlueMoon-Thu-phi-TV4.pptx` | TV4 + TV5 | Đã có bản TV4 trên `main`; tiếp tục tổng hợp toàn nhóm |
| 15 | Video demo | Video 7–10 phút trên môi trường Deploy live | TV6 | Thực hiện sau Code Freeze |
