# TRACEABILITY MATRIX — BLUEMOON v1.0 + v2.0

| Thuộc tính       | Thông tin                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Người viết**   | **TV6** — QA Automation & PM                                                                                                                 |
| **Người review** | **TV1** (BE Lead), **TV4** (FE Lead)                                                                                                         |
| **Tài liệu gốc** | `docs/SRS.md`, `docs/USER_STORIES.md`, `docs/api/openapi.yaml` 2.0.0, `tests/TEST_PLAN.md`, `tests/manual/MANUAL_TEST_CASES.md`              |
| **Mã test**      | `backend/tests/integration/*.test.js` (Integration Test), `tests/manual/MANUAL_TEST_CASES.md` (thủ công), `tests/e2e/specs/*.spec.cjs` (E2E) |
| **Cập nhật**     | 24/12/2026                                                                                                                                   |

---

## 1. Cách đọc

Ma trận nối từ yêu cầu xuống tới kiểm thử theo chiều: **FR (SRS) → PBI → User Story → API → Màn hình → Integration Test → Test case thủ công → Luồng E2E**. Một yêu cầu được tính là đã kiểm thử khi có ít nhất một ca tự động hoặc thủ công trỏ tới nó và ca đó đạt.

**Ký hiệu cột Kết quả:**

| Ký hiệu | Ý nghĩa                                                                    |
| ------- | -------------------------------------------------------------------------- |
| `Đạt`   | Mọi ca đã chạy và đạt                                                      |
| `Lỗi`   | Có ca phát hiện lỗi còn mở, ghi mã lỗi bên cạnh (BUG-IT-xx hoặc số issue)  |
| `Chờ`   | Đã có ca nhưng chưa chạy (thủ công, E2E) hoặc màn hình còn ở PR chưa merge |

**Nguồn kết quả Integration Test:** `npm run test:it` trên PostgreSQL local ngày 23/12/2026, 11 suite, 427/427 đạt. Trong đó 9 ca được giữ bằng `test.failing` vì lỗi backend đã biết (mục 5): ca đạt nghĩa là lỗi vẫn còn, khi lỗi được sửa thì ca báo đỏ và đổi thành `test`. Vì vậy US có ca `test.failing` được ghi `Lỗi`, không ghi `Đạt`.

**Nguồn kết quả E2E:** `npm test` trong `tests/e2e/` (Playwright, Chromium) trên PostgreSQL local ngày 24/12/2026, mã `main` đã có PR #70 → #73. 4 luồng E2E-01 → 04 đạt, chạy cả 2 chế độ: nạp lại seed trước mỗi luồng và một lần seed cho cả 4 luồng. E2E-04b được giữ bằng `test.fail()` vì BUG-E2E-01, cùng quy ước với `test.failing` của Integration Test.

**Ca RBAC:** `rbac.test.js` gọi thật cả 49 API nghiệp vụ với mọi vai trò, kiểm tra `401`, `403` và phản hồi đúng schema. Ca này được tính cho mọi US có API trong ma trận phân quyền (mục 8 Test Plan), nên không ghi lặp ở từng dòng.

---

## 2. Tổng hợp theo yêu cầu chức năng (FR)

| FR    | Tên (SRS)                              | PBI    | User Story | API | File Integration Test                     | Kết quả IT              |
| ----- | -------------------------------------- | ------ | ---------- | --: | ----------------------------------------- | ----------------------- |
| FR-01 | Đăng nhập, đăng xuất, làm mới phiên    | PBI-01 | US-01 → 03 |   3 | `auth.test.js`, `auth-rate-limit.test.js` | Đạt                     |
| FR-02 | Hồ sơ cá nhân, đổi mật khẩu            | PBI-02 | US-04, 05  |   3 | `auth-password.test.js`, `users.test.js`  | Lỗi (BUG-IT-01)         |
| FR-03 | Quản lý tài khoản BQT, Soft-Disable    | PBI-03 | US-06 → 08 |   4 | `users.test.js`                           | Đạt                     |
| FR-04 | Nhật ký kiểm toán                      | PBI-04 | US-09      |   1 | `auditLogs.test.js`                       | Đạt                     |
| FR-05 | Danh mục căn hộ                        | PBI-05 | US-10, 11  |   2 | `residency.test.js`                       | Đạt                     |
| FR-06 | Hồ sơ hộ khẩu                          | PBI-06 | US-12 → 14 |   4 | `residency.test.js`                       | Lỗi (BUG-IT-02, 03, 04) |
| FR-07 | Tách hộ khẩu                           | PBI-07 | US-15      |   1 | `residency.test.js`                       | Đạt                     |
| FR-08 | Đổi chủ hộ                             | PBI-07 | US-16      |   1 | `residency.test.js`                       | Đạt                     |
| FR-09 | Nhân khẩu và biến động                 | PBI-08 | US-17 → 21 |   5 | `residency.test.js`                       | Đạt                     |
| FR-10 | Tạm trú, tạm vắng                      | PBI-09 | US-22, 23  |   3 | `residency.test.js`                       | Đạt                     |
| FR-11 | Xuất dữ liệu cơ quan chức năng         | PBI-09 | US-24      |   1 | `residency.test.js`                       | Đạt                     |
| FR-12 | Khoản thu, đơn giá                     | PBI-10 | US-25 → 27 |   4 | `finance.test.js`                         | Đạt                     |
| FR-13 | Đợt đóng góp quỹ tự nguyện             | PBI-11 | US-28, 29  |   2 | `finance.test.js`, `statsReports.test.js` | Đạt                     |
| FR-14 | Kỳ thu tháng, hóa đơn                  | PBI-12 | US-30 → 33 |   6 | `finance.test.js`                         | Lỗi (#55)               |
| FR-15 | Thu phí, biên lai, lịch sử nộp         | PBI-13 | US-34 → 38 |   4 | `finance.test.js`                         | Lỗi (BUG-IT-05, 06)     |
| FR-16 | Hủy phiếu thu                          | PBI-14 | US-39, 40  |   1 | `finance.test.js`                         | Đạt                     |
| FR-17 | Dashboard KPI                          | PBI-15 | US-41      |   1 | `statsReports.test.js`                    | Đạt                     |
| FR-18 | Thống kê theo kỳ và theo quỹ           | PBI-15 | US-42, 29  |   2 | `statsReports.test.js`                    | Đạt                     |
| FR-19 | Tra cứu công nợ                        | PBI-16 | US-43      |   1 | `statsReports.test.js`                    | Đạt                     |
| FR-20 | Xuất báo cáo Excel/CSV                 | PBI-16 | US-44, 45  |   2 | `statsReports.test.js`                    | Đạt                     |
| FR-21 | Phương tiện gửi xe                     | PBI-17 | US-46, 47  |   4 | `v2.test.js`                              | Đạt                     |
| FR-22 | Tính phí gửi xe vào kỳ thu             | PBI-18 | US-48, 49  |   1 | `v2.test.js`                              | Lỗi (#55)               |
| FR-23 | Nhập bảng kê điện, nước, internet      | PBI-19 | US-50 → 52 |   3 | `v2.test.js`                              | Lỗi (#55)               |
| FR-24 | Thống kê và đối soát thu hộ            | PBI-21 | US-54, 55  |   2 | `v2.test.js`                              | Lỗi (BUG-E2E-01)        |
| —     | Thu gộp mọi khoản (FR-15 + FR-22 + 23) | PBI-20 | US-53      |   1 | `v2.test.js`, `finance.test.js`           | Đạt                     |

Ngoài 61 API nghiệp vụ còn `GET /api/health` (NFR-10), có trong `rbac.test.js` phần bỏ qua và trong Postman Collection.

---

## 3. Ma trận chi tiết theo User Story

Cột **IT** ghi mã ca trong `backend/tests/integration/`, dạng `IT-HH-01…03` nghĩa là `IT-HH-01`, `IT-HH-02`, `IT-HH-03`. Cột **Thủ công** ghi mã ca trong `tests/manual/MANUAL_TEST_CASES.md`. Cột **E2E** ghi mã luồng trong mục 3.4 Test Plan: E2E-01 `flow1-residency`, E2E-02 `flow2-billing`, E2E-03 `flow3-parking`, E2E-04 và E2E-04b `flow4-utilities` (thư mục `tests/e2e/specs/`).

### 3.1. P1 — Xác thực, tài khoản, nhật ký (Sprint 1)

| US    | FR            | API                                                  | Màn hình                    | IT                                | Thủ công          | E2E    | Kết quả                   |
| ----- | ------------- | ---------------------------------------------------- | --------------------------- | --------------------------------- | ----------------- | ------ | ------------------------- |
| US-01 | FR-01         | `POST /auth/login`                                   | `LoginPage`                 | IT-AUTH-01…05, IT-RATE-01         | TC-AUTH-01…05, 09 | E2E-01 | IT Đạt · TC Chờ · E2E Đạt |
| US-02 | FR-01         | `POST /auth/refresh`, `GET /auth/me`                 | `AuthContext`, Axios client | IT-AUTH-06…12, IT-RATE-03         | TC-AUTH-06, 07    | —      | IT Đạt · TC Chờ           |
| US-03 | FR-01         | `POST /auth/logout`                                  | Header                      | IT-AUTH-13, 14                    | TC-AUTH-08        | —      | IT Đạt · TC Chờ           |
| US-04 | FR-02         | `GET /auth/me`, `PATCH /users/profile`               | `ProfileChangePasswordPage` | IT-USR-RBAC (hồ sơ), IT-USR-17…21 | TC-USR-01, 02     | —      | IT Đạt · TC Chờ           |
| US-05 | FR-02         | `PATCH /auth/change-password`                        | `ProfileChangePasswordPage` | IT-PWD-01…05, IT-RATE-02          | TC-USR-03, 04     | —      | Lỗi BUG-IT-01 (IT-PWD-05) |
| US-06 | FR-03         | `GET /users`                                         | `UserManagementPage`        | IT-USR-01…04, IT-USR-RBAC         | TC-USR-05         | —      | IT Đạt · TC Chờ           |
| US-07 | FR-03         | `POST /users`                                        | `UserManagementPage`        | IT-USR-05…07                      | TC-USR-06, 07     | E2E-01 | IT Đạt · TC Chờ · E2E Đạt |
| US-08 | FR-03, NFR-02 | `PATCH /users/{id}/role`, `PATCH /users/{id}/status` | `UserManagementPage`        | IT-USR-08…16, IT-AUTH-09          | TC-USR-08…10      | —      | IT Đạt · TC Chờ           |
| US-09 | FR-04         | `GET /audit-logs`                                    | `AuditLogPage`              | IT-AUD-01…06                      | TC-AUD-01         | —      | IT Đạt · TC Chờ           |

### 3.2. P2 — Căn hộ, hộ khẩu, nhân khẩu, tạm trú (Sprint 1)

| US    | FR            | API                                       | Màn hình                                   | IT               | Thủ công      | E2E    | Kết quả                                        |
| ----- | ------------- | ----------------------------------------- | ------------------------------------------ | ---------------- | ------------- | ------ | ---------------------------------------------- |
| US-10 | FR-05         | `GET /apartments`                         | `ApartmentListPage`                        | IT-APT-01        | TC-APT-01, 05 | —      | IT Đạt · TC Chờ                                |
| US-11 | FR-05         | `POST /apartments`                        | `ApartmentListPage`                        | IT-APT-02…04     | TC-APT-02…04  | —      | IT Đạt · TC Chờ                                |
| US-12 | FR-06         | `GET /households`, `GET /households/{id}` | `HouseholdListPage`, `HouseholdDetailPage` | IT-HH-03…05      | TC-HH-01, 12  | —      | Lỗi BUG-IT-03 (IT-HH-04)                       |
| US-13 | FR-06, NFR-04 | `POST /households`                        | `HouseholdListPage`                        | IT-HH-01, 02     | TC-HH-02…05   | E2E-01 | IT Đạt · TC Chờ · E2E Đạt                      |
| US-14 | FR-06, NFR-04 | `PATCH /households/{id}`                  | `HouseholdDetailPage`                      | IT-HH-06…10      | TC-HH-06…08   | —      | Lỗi BUG-IT-02 (IT-HH-07), BUG-IT-04 (IT-HH-10) |
| US-15 | FR-07, NFR-04 | `POST /households/{id}/split`             | `HouseholdDetailPage`                      | IT-SPL-01…03     | TC-HH-09, 10  | —      | IT Đạt · TC Chờ                                |
| US-16 | FR-08, NFR-04 | `PATCH /households/{id}/change-head`      | `HouseholdDetailPage`                      | IT-HEAD-01, 02   | TC-HH-11      | —      | IT Đạt · TC Chờ                                |
| US-17 | FR-09         | `GET /residents`                          | `ResidentListPage`                         | IT-RSD-09…13     | TC-RSD-01, 08 | —      | IT Đạt · TC Chờ                                |
| US-18 | FR-09, NFR-04 | `POST /residents`                         | `ResidentListPage`, `HouseholdDetailPage`  | IT-RSD-01…03     | TC-RSD-02, 03 | E2E-01 | IT Đạt · TC Chờ · E2E Đạt                      |
| US-19 | FR-09         | `PATCH /residents/{id}`                   | `ResidentListPage`                         | IT-RSD-04, 05    | TC-RSD-04     | —      | IT Đạt · TC Chờ                                |
| US-20 | FR-09, NFR-04 | `DELETE /residents/{id}`                  | `ResidentListPage`                         | IT-RSD-06, 07    | TC-RSD-05, 06 | —      | IT Đạt · TC Chờ                                |
| US-21 | FR-09         | `GET /residents/history`                  | `ResidentHistoryPage`                      | IT-RSD-08        | TC-RSD-07     | —      | IT Đạt · TC Chờ                                |
| US-22 | FR-10, NFR-04 | `GET`, `POST /temporary-residences`       | `TemporaryResidencePage`                   | IT-TMP-01…03, 06 | TC-TMP-01…03  | E2E-01 | IT Đạt · TC Chờ · E2E Đạt                      |
| US-23 | FR-10         | `PATCH /temporary-residences/{id}`        | `TemporaryResidencePage`                   | IT-TMP-04, 05    | TC-TMP-04, 05 | —      | IT Đạt · TC Chờ                                |
| US-24 | FR-11         | `GET /residents/authority-export`         | `AuthorityExportPage`                      | IT-EXP-01, 02    | TC-EXP-01, 02 | E2E-01 | IT Đạt · TC Chờ · E2E Đạt                      |

### 3.3. P3, P4 — Khoản thu, quỹ, kỳ thu, thu phí, hủy phiếu (Sprint 1)

| US    | FR            | API                                                     | Màn hình                  | IT                                      | Thủ công         | E2E    | Kết quả                             |
| ----- | ------------- | ------------------------------------------------------- | ------------------------- | --------------------------------------- | ---------------- | ------ | ----------------------------------- |
| US-25 | FR-12         | `GET /fee-types`                                        | `FeeTypeListPage`         | IT-FEE-06…09                            | TC-FEE-01        | —      | IT Đạt · TC Chờ                     |
| US-26 | FR-12         | `POST`, `PATCH`, `DELETE /fee-types`                    | `FeeTypeListPage`         | IT-FEE-01…05                            | TC-FEE-02…05, 07 | —      | IT Đạt · TC Chờ                     |
| US-27 | FR-12         | `GET /audit-logs` (lọc `FEE_PRICE_UPDATED`)             | `FeeRateHistoryPage`      | IT-FEE-04, IT-AUD-02                    | TC-FEE-06        | —      | IT Đạt · TC Chờ                     |
| US-28 | FR-13         | `GET`, `POST /voluntary-campaigns`                      | `VoluntaryCampaignPage`   | IT-VOL-01                               | TC-VOL-01, 02    | —      | IT Đạt · TC Chờ                     |
| US-29 | FR-13, FR-18  | `GET /stats/voluntary`                                  | `VoluntaryCampaignPage`   | IT-STA-04                               | TC-VOL-03        | —      | IT Đạt · TC Chờ                     |
| US-30 | FR-14         | `GET`, `POST /billing-periods`                          | `BillingPeriodListPage`   | IT-BP-01, 02                            | TC-BP-01, 02, 08 | E2E-02 | IT Đạt · TC Chờ · E2E Đạt           |
| US-31 | FR-14, NFR-04 | `POST /billing-periods/{id}/generate`                   | `BillingPeriodDetailPage` | IT-BP-03, 04, IT-ORD-01, 02             | TC-BP-03, 04     | E2E-02 | Lỗi #55 (IT-ORD-01, 02) · E2E Đạt   |
| US-32 | FR-14         | `GET /invoices`, `GET /invoices/{id}`                   | `InvoiceDetailPage`       | IT-INV-01, 02                           | TC-BP-05         | —      | IT Đạt · TC Chờ                     |
| US-33 | FR-14         | `PATCH /billing-periods/{id}/close`                     | `BillingPeriodDetailPage` | IT-BP-05, IT-PAY-13                     | TC-BP-06, 07     | E2E-02 | IT Đạt · TC Chờ · E2E Đạt           |
| US-34 | FR-15, NFR-04 | `POST /payments`                                        | `PaymentCollectionPage`   | IT-PAY-01…03, 07…09, 12                 | TC-PAY-01…05     | E2E-02 | Lỗi BUG-IT-06 (IT-PAY-02) · E2E Đạt |
| US-35 | FR-15, NFR-05 | `POST /payments` (`Idempotency-Key`)                    | `PaymentCollectionPage`   | IT-PAY-04…06                            | TC-PAY-06, 08    | E2E-02 | IT Đạt · TC Chờ · E2E Đạt           |
| US-36 | FR-15         | `POST /payments` (`feeTypeId`)                          | `PaymentCollectionPage`   | IT-PAY-10, 11                           | TC-PAY-07        | —      | IT Đạt · TC Chờ                     |
| US-37 | FR-15         | `GET /payments/{id}/receipt`                            | `ReceiptPrintPage`        | IT-RCP-01                               | TC-RCP-01…03     | —      | IT Đạt · TC Chờ                     |
| US-38 | FR-15         | `GET /households/{id}/payment-history`, `GET /payments` | `PaymentHistoryPage`      | IT-HIST-01, IT-PAY-14                   | TC-HIS-01…03     | —      | Lỗi BUG-IT-05 (IT-HIST-01)          |
| US-39 | FR-16, NFR-04 | `POST /payments/{id}/void`                              | `VoidPaymentPage`         | IT-VOID-01…04                           | TC-VOID-01…03    | E2E-02 | IT Đạt · TC Chờ · E2E Đạt           |
| US-40 | FR-16         | `GET /payments` (phiếu `VOIDED`)                        | `VoidPaymentPage`         | IT-HIST-01 (có phiếu `VOIDED`), IT-RBAC | TC-VOID-04       | —      | IT Đạt · TC Chờ                     |

### 3.4. P5 — Dashboard, công nợ, báo cáo (Sprint 1)

| US    | FR            | API                                            | Màn hình           | IT                        | Thủ công          | E2E    | Kết quả                   |
| ----- | ------------- | ---------------------------------------------- | ------------------ | ------------------------- | ----------------- | ------ | ------------------------- |
| US-41 | FR-17, NFR-06 | `GET /stats/dashboard`                         | `DashboardPage`    | IT-STA-01, 02, IT-PERF-01 | TC-STA-01, 02, 04 | E2E-02 | IT Đạt · TC Chờ · E2E Đạt |
| US-42 | FR-18         | `GET /stats/by-period`, `GET /stats/voluntary` | `DashboardPage`    | IT-STA-03, 04             | TC-STA-03         | —      | IT Đạt · TC Chờ           |
| US-43 | FR-19         | `GET /stats/debtors`                           | `DebtLookupPage`   | IT-STA-05, 06             | TC-STA-05, 06     | —      | IT Đạt · TC Chờ           |
| US-44 | FR-20, NFR-06 | `GET /reports/export/monthly`                  | `ReportExportPage` | IT-RPT-01…03, IT-PERF-02  | TC-RPT-01, 03     | E2E-02 | IT Đạt · TC Chờ · E2E Đạt |
| US-45 | FR-20         | `GET /reports/export/voluntary`                | `ReportExportPage` | IT-RPT-04, 05             | TC-RPT-02         | —      | IT Đạt · TC Chờ           |

### 3.5. P6 — Gửi xe, thu hộ (Sprint 2, v2.0)

| US    | FR                  | API                                            | Màn hình                                     | IT                              | Thủ công             | E2E             | Kết quả                                    |
| ----- | ------------------- | ---------------------------------------------- | -------------------------------------------- | ------------------------------- | -------------------- | --------------- | ------------------------------------------ |
| US-46 | FR-21               | `GET`, `POST`, `PATCH /vehicles`               | `VehicleManagementPage`                      | IT-VEH-01…06, 10                | TC-VEH-01…05, 07, 08 | E2E-03          | IT Đạt · TC Chờ · E2E Đạt                  |
| US-47 | FR-21               | `DELETE /vehicles/{id}`                        | `VehicleManagementPage`                      | IT-VEH-07…09                    | TC-VEH-06            | —               | IT Đạt · TC Chờ                            |
| US-48 | FR-22               | `POST /billing-periods/{id}/calculate-parking` | `ParkingFeeSummaryPage`                      | IT-PRK-01…05, IT-ORD-02         | TC-PRK-02…04         | E2E-03          | Lỗi #55 (IT-ORD-02) · E2E Đạt              |
| US-49 | FR-22               | `GET /vehicles`, `GET /stats/v2-summary`       | `ParkingFeeSummaryPage`                      | IT-VEH-05, IT-V2S-01, 02        | TC-PRK-01            | —               | IT Đạt · TC Chờ                            |
| US-50 | FR-23               | `GET /utilities/template`                      | `UtilityImportPage`                          | IT-UTL-01, 02                   | TC-UTL-01            | E2E-04          | IT Đạt · TC Chờ · E2E Đạt                  |
| US-51 | FR-23               | `POST /utilities/import/preview`               | `UtilityImportPage`                          | IT-UTL-03…07                    | TC-UTL-02…05, 08     | E2E-04          | IT Đạt · TC Chờ · E2E Đạt                  |
| US-52 | FR-23, NFR-04       | `POST /utilities/import/commit`                | `UtilityImportPage`                          | IT-UTL-08…13, IT-ORD-01         | TC-UTL-06, 07, 09    | E2E-04          | Lỗi #55 (IT-ORD-01, IT-UTL-13) · E2E Đạt   |
| US-53 | FR-15, FR-22, FR-23 | `POST /payments`                               | `PaymentCollectionPage`, `InvoiceDetailPage` | IT-PRK-03, IT-UTL-08, IT-PAY-03 | TC-PAY-09            | E2E-03, E2E-04  | IT Đạt · TC Chờ · E2E Đạt                  |
| US-54 | FR-24, FR-17        | `GET /stats/v2-summary`                        | `UtilityReconciliationPage`, `DashboardPage` | IT-V2S-01…03                    | TC-REC-01, 02        | E2E-04, E2E-04b | IT Đạt · TC Chờ · Lỗi BUG-E2E-01 (E2E-04b) |
| US-55 | FR-24               | `GET /reports/export/utilities`                | `UtilityReconciliationPage`                  | IT-V2S-04, 05                   | TC-REC-03, 04        | E2E-04, E2E-04b | IT Đạt · TC Chờ · Lỗi BUG-E2E-01 (E2E-04b) |

---

## 4. Yêu cầu phi chức năng (NFR)

| NFR    | Nội dung                      | Kiểm thử tự động                                                                                  | Thủ công                  | Kết quả         |
| ------ | ----------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------- | --------------- |
| NFR-01 | Mật khẩu băm, cookie HttpOnly | IT-AUTH-01 (cookie HttpOnly), IT-USR-01 (không lộ `passwordHash`), Unit `auth/`                   | TC-AUTH-07                | IT Đạt · TC Chờ |
| NFR-02 | RBAC, Soft-Disable            | `rbac.test.js` (201 ca), IT-AUTH-09, IT-USR-13, IT-USR-RBAC                                       | TC-AUTH-10, 11, TC-USR-09 | IT Đạt · TC Chờ |
| NFR-03 | helmet, CORS, rate limit, Zod | IT-RATE-01…03, ca `400 VALIDATION_ERROR` ở mọi file, Unit `middlewares/`                          | —                         | IT Đạt          |
| NFR-04 | Transaction                   | IT-HH-01, IT-SPL-01, IT-RSD-01, IT-BP-03, IT-PAY-01, IT-VOID-02, IT-UTL-09 (lỗi thì không ghi gì) | TC-HH-04                  | IT Đạt · TC Chờ |
| NFR-05 | Chống thu trùng               | IT-PAY-04…07                                                                                      | TC-PAY-06, 08             | IT Đạt · TC Chờ |
| NFR-06 | API < 500ms, báo cáo < 3 giây | IT-PERF-01 (8 API dưới 500ms), IT-PERF-02 (xuất Excel dưới 3 giây), đo trên dữ liệu seed          | TC-UI-08                  | IT Đạt · TC Chờ |
| NFR-07 | Kiến trúc, ESLint, Prettier   | CI: `npm run lint`, `format:check` trên mọi PR                                                    | —                         | Đạt (CI)        |
| NFR-08 | CI chạy Unit, Vitest, IT      | `.github/workflows/ci.yml`: Unit BE, Vitest FE, Integration Test trên PostgreSQL                  | —                         | Đạt (CI)        |
| NFR-09 | Tiếng Việt, responsive        | Vitest FE (`frontend/src/__tests__/`)                                                             | TC-UI-01…07               | Chờ             |
| NFR-10 | Deploy, `/api/health`, seed   | Unit `health/`                                                                                    | Kiểm tra trên link deploy | Chờ link deploy |

---

## 5. Lỗi đang mở ảnh hưởng tới truy vết

| Mã         | Ca phát hiện                    | US            | Mô tả ngắn                                                                                                                   | Phụ trách |
| ---------- | ------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------- |
| BUG-IT-01  | IT-PWD-05                       | US-05         | Đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị trả 401                                                                | TV1       |
| BUG-IT-02  | IT-HH-07                        | US-14         | Hộ đã chuyển đi vẫn sửa được                                                                                                 | TV2       |
| BUG-IT-03  | IT-HH-04                        | US-12         | Chi tiết hộ trả cả nhân khẩu đã chuyển đi                                                                                    | TV2       |
| BUG-IT-04  | IT-HH-10                        | US-14         | Cả hộ chuyển đi nhưng nhân khẩu vẫn đang cư trú                                                                              | TV2       |
| BUG-IT-05  | IT-HIST-01                      | US-38         | Lịch sử nộp phí của hộ trả object thay vì mảng, tab lịch sử trống                                                            | TV3       |
| BUG-IT-06  | IT-PAY-02                       | US-34         | Phản hồi sau khi thu trả `paidAmount` cũ                                                                                     | TV3       |
| #55        | IT-ORD-01, IT-ORD-02, IT-UTL-13 | US-31, 48, 52 | Nhập bảng kê hoặc tính tiền xe trước khi phát hành thì hóa đơn thiếu phí bắt buộc. Bảng kê `amount: null` bị ghi thành 0     | TV3       |
| BUG-E2E-01 | E2E-04b                         | US-54, 55     | Hóa đơn đã thu đủ nhưng bảng kê thu hộ vẫn `BILLED`, không chuyển sang `PAID`. Màn đối soát luôn báo "Đã thu hộ xong" bằng 0 | TV3       |

Chi tiết từng lỗi nằm trong `backend/tests/integration/README.md`, `tests/e2e/README.md` và Bug Report ở `tests/reports/`.

---

## 6. Độ phủ

| Chỉ số                              | Số lượng | Ghi chú                                                                                                                                               |
| ----------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR có Integration Test              | 24 / 24  |                                                                                                                                                       |
| User Story có Integration Test      | 55 / 55  | Mọi US có ca nghiệp vụ riêng, ngoài ca phân quyền                                                                                                     |
| User Story có test case thủ công    | 55 / 55  | 133 ca                                                                                                                                                |
| User Story nằm trong luồng E2E      | 22 / 55  | 4 luồng đầu-cuối đều đạt, chỉ chọn các bước chính                                                                                                     |
| API nghiệp vụ có Integration Test   | 61 / 61  | Cộng `GET /api/health` là 62                                                                                                                          |
| API cần đăng nhập có ca `401`/`403` | 59 / 59  | 49 API nghiệp vụ trong `rbac.test.js`, 4 API tài khoản (IT-USR-RBAC), nhật ký (IT-AUD-RBAC), xác thực và hồ sơ (IT-AUTH-07, 12, IT-PWD-01, IT-USR-21) |
| NFR có kiểm thử                     | 10 / 10  | NFR-06 đo trên dữ liệu seed. Đo với 500 hộ ngoài phạm vi Integration Test, kiểm tra lại bằng TC-UI-08 trên bản deploy                                 |
| User Story chưa có lỗi mở và IT đạt | 45 / 55  | 10 US còn lỗi: US-05, 12, 14, 34, 38 (BUG-IT-01 → 06; US-14 có 2 lỗi) và US-31, 48, 52 (issue #55), US-54, 55 (BUG-E2E-01)                            |

**Khoảng trống còn lại:** cột Kết quả thủ công, điền sau khi chạy (Test Execution Report Sprint 2). E2E chạy lại trên link deploy khi có.

Ngày 23/12/2026 đã bù 4 khoảng trống ở bản đầu bằng 20 ca mới trong PR #76: IT-RSD-09…13 (tìm nhân khẩu), IT-FEE-06…09 (lọc khoản thu), IT-USR-21 (`401` khi sửa hồ sơ), `performance.test.js` (NFR-06). Issue #55 có 3 ca tái hiện IT-ORD-01, IT-ORD-02, IT-UTL-13, giữ bằng `test.failing` đến khi TV3 sửa.

---

## 7. Việc còn lại để chốt ma trận

| #   | Việc                                            | Ô cập nhật                                                        | Chờ                                               |
| --- | ----------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------- |
| 1   | Chạy 133 test case thủ công                     | `TC Chờ` ở mục 3, 4 thành `Đạt` hoặc `Lỗi #issue`                 | Người chạy                                        |
| 2   | ~~Viết và chạy E2E (Playwright)~~ Xong 24/12    | Cột E2E đã ghi mã luồng và kết quả. Còn chạy lại trên link deploy | Merge PR E2E (`test/e2e-playwright`), link deploy |
| 3   | Tạo GitHub Issue cho BUG-IT-01 → 06, BUG-E2E-01 | Mục 5: thay mã BUG bằng số issue                                  | TV6 tạo issue                                     |
| 4   | Lỗi được sửa                                    | `Lỗi` thành `Đạt`, đổi `test.failing` thành `test`                | TV1, TV2, TV3                                     |
| 5   | Kiểm tra trên bản deploy                        | NFR-06 (TC-UI-08), NFR-10                                         | Link Vercel + Render                              |
| 6   | Chốt số liệu sau code freeze                    | Mục 1, 6: chạy lại toàn bộ test trên `main`                       | Giờ code freeze                                   |
