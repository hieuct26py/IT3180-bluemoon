# BUG REPORT — BLUEMOON v1.0 + v2.0

| Thuộc tính       | Thông tin                                                                               |
| ---------------- | --------------------------------------------------------------------------------------- |
| **Người viết**   | **TV6** — QA Automation & PM                                                            |
| **Người review** | **TV1** (BE Lead), **TV3** (BE Tài chính)                                               |
| **Cập nhật**     | 24/12/2026                                                                              |
| **Nguồn**        | GitHub Issues gắn nhãn `bug`. Quy trình và thang mức độ theo mục 7 `tests/TEST_PLAN.md` |

**Quy trình:** TV6 phát hiện lỗi bằng test → viết ca tự động tái hiện, giữ bằng `test.failing` hoặc `test.fail()` → tạo GitHub Issue, gắn `bug`, giao người phụ trách module → người sửa mở PR ghi `Fixes #<số>` và đổi ca giữ lỗi thành `test` → TV6 chạy lại test và đóng issue.

---

## 1. Tổng hợp

| Issue | Mã nội bộ  | Tóm tắt                                                                     | Module       | Mức          | Phụ trách  | Phát hiện bởi       | Ca tái hiện                     | US            | Trạng thái           |
| ----- | ---------- | --------------------------------------------------------------------------- | ------------ | ------------ | ---------- | ------------------- | ------------------------------- | ------------- | -------------------- |
| #55   | —          | Phát hành sau khi tính tiền xe hoặc nhập bảng kê có thể bỏ sót phí bắt buộc | Tài chính v2 | Nghiêm trọng | TV3 (Tuấn) | Review, IT tái hiện | IT-ORD-01, IT-ORD-02, IT-UTL-13 | US-31, 48, 52 | Đã sửa (PR #89, #92) |
| #80   | BUG-E2E-01 | Bảng kê thu hộ không chuyển `PAID` khi hóa đơn đã thu đủ                    | Thu hộ v2    | Cao          | TV3 (Tuấn) | E2E                 | E2E-04b                         | US-54, 55     | Đã sửa (PR #89)      |
| #81   | BUG-IT-01  | Đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị `401`                 | Xác thực     | Trung bình   | TV1 (Hiếu) | Integration Test    | IT-PWD-05                       | US-05         | Đã sửa (PR #90)      |
| #82   | BUG-IT-02  | Hộ khẩu đã chuyển đi vẫn sửa được                                           | Cư dân       | Trung bình   | TV2 (Phúc) | Integration Test    | IT-HH-07                        | US-14         | Đã sửa (PR #88, #92) |
| #83   | BUG-IT-03  | Chi tiết hộ khẩu trả cả nhân khẩu đã chuyển đi                              | Cư dân       | Cao          | TV2 (Phúc) | Integration Test    | IT-HH-04                        | US-12         | Đã sửa (PR #88, #92) |
| #84   | BUG-IT-04  | Cả hộ chuyển đi nhưng nhân khẩu vẫn đang cư trú                             | Cư dân       | Cao          | TV2 (Phúc) | Integration Test    | IT-HH-10                        | US-14         | Đã sửa (PR #88, #92) |
| #85   | BUG-IT-05  | Lịch sử nộp phí của hộ trả object thay vì mảng, tab lịch sử trống           | Tài chính    | Cao          | TV3 (Tuấn) | Integration Test    | IT-HIST-01                      | US-38         | Đã sửa (PR #91, #92) |
| #86   | BUG-IT-06  | Phản hồi sau khi thu tiền trả số đã thu cũ                                  | Tài chính    | Cao          | TV3 (Tuấn) | Integration Test    | IT-PAY-02                       | US-34         | Đã sửa (PR #91, #92) |

| Thống kê             | Số lượng                                                            |
| -------------------- | ------------------------------------------------------------------- |
| Tổng lỗi             | 8, đang mở 0, đã đóng 8                                             |
| Theo mức             | Nghiêm trọng 1 · Cao 5 · Trung bình 2 · Thấp 0                      |
| Theo người phụ trách | TV3: 4 (#55, #80, #85, #86) · TV2: 3 (#82, #83, #84) · TV1: 1 (#81) |
| Theo cấp phát hiện   | Integration Test 6 · E2E 1 · Review 1 (#55, có IT tái hiện)         |
| Theo phân hệ         | Tài chính và v2: 4 · Cư dân: 3 · Xác thực: 1                        |

**PR sửa từng lỗi:** #88 (cư dân: #82, #83, #84), #89 (thu phí v2: #55, #80), #90 (xác thực: #81), #91 (thu phí: #85, #86).

**Kết quả kiểm chứng sau khi sửa (24/12/2026 trên `main` commit `6e1e3ef`):** Toàn bộ 8/8 issue đã được sửa xong qua các PR `#88`–`#91`, mở khóa toàn bộ ca giữ lỗi `test.failing` / `test.fail()` (`#89`, `#90`, `#92`) và đóng trên GitHub Issues (`0` issue mở):

- Backend Jest Unit Test: **55/55 suites, 320/320 tests Pass**
- Frontend Vitest + RTL: **34/34 files, 289/289 tests Pass**
- Backend Integration Test (PostgreSQL `bluemoon_test`): **11/11 suites, 427/427 tests Pass** (`0` `test.failing`)
- Playwright E2E (`http://localhost:5173`): **5/5 ca (`E2E-01`, `E2E-02`, `E2E-03`, `E2E-04`, `E2E-04b`) Pass** (`0` `test.fail()`)

---

## 2. Chi tiết từng lỗi

### #55 — Phát hành sau khi tính tiền xe hoặc nhập bảng kê có thể bỏ sót phí bắt buộc

- **Mức:** Nghiêm trọng, vì sai dữ liệu tiền.
- **API:** `POST /billing-periods/{id}/generate`, `POST /billing-periods/{id}/calculate-parking`, `POST /utilities/import/commit`.
- **Tái hiện:** tạo kỳ thu mới → tính phí gửi xe hoặc nhập bảng kê trước → phát hành hóa đơn.
- **Mong đợi:** hóa đơn có đủ phí quản lý, phí dịch vụ cộng phí gửi xe hoặc thu hộ.
- **Thực tế:** phát hành trả `201` nhưng hộ chỉ có dòng thu hộ, thiếu phí bắt buộc, hoặc phát hành trả `409`. Ngoài ra nhập bảng kê với `amount: null` vẫn trả `201` và ghi số 0.
- **Ca:** IT-ORD-01, IT-ORD-02, IT-UTL-13 trong `v2.test.js`.
- **Đã sửa (PR #89):** phát hành bổ sung phí bắt buộc cho hộ đã có hóa đơn, `amount: null` trả `400`.
- **Ghi chú:** issue do `UVLT3000` tạo ngày 21/12/2026, chưa có assignee trên GitHub. Theo phân công module, TV3 phụ trách. TV6 viết 3 ca Integration Test tái hiện.

### #80 — Bảng kê thu hộ không chuyển `PAID` khi hóa đơn đã thu đủ

- **Mức:** Cao. Màn đối soát (chức năng chính của US-54) luôn báo sai.
- **API / màn:** `GET /stats/v2-summary`, `GET /reports/export/utilities`, màn Đối soát thu hộ.
- **Tái hiện:** phát hành kỳ 01/2027 → nhập bảng kê căn 601 (điện 525.000, nước 130.000, internet 220.000) → thu đủ hóa đơn `INV-2027-01-HK-601` → mở Đối soát thu hộ.
- **Mong đợi:** 3 dòng ở trạng thái `PAID`, "Đã thu hộ xong" = 875.000 đ.
- **Thực tế (trước khi sửa):** 3 dòng vẫn `BILLED`, "Đã thu hộ xong" = 0 đ.
- **Sau khi sửa:** 3 dòng `PAID`, "Đã thu hộ xong" = 875.000 đ. Xem ảnh `evidence/e2e/E2E-04-03-doi-soat.png`.
- **Nguyên nhân:** không có code cập nhật `utilityBill.status` sang `PAID`. `PrismaUtilityBillRepository` chỉ đặt `PAID` khi `amount = 0`. `InvoiceStatusObserver` không xử lý `utilityBill`.
- **Ca:** E2E-04b trong `tests/e2e/specs/flow4-utilities.spec.cjs`.

### #81 — Đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị `401`

- **Mức:** Trung bình. Chỉ xảy ra khi thao tác trong cùng một giây, đăng nhập lại là dùng được.
- **API:** `PATCH /auth/change-password`, `POST /auth/login`.
- **Nguyên nhân:** JWT `iat` tính theo giây còn `passwordChangedAt` tính theo mili giây (`authMiddleware.js:79`), nên token cấp trong cùng giây bị coi là cũ.
- **Ca:** IT-PWD-05 trong `auth-password.test.js`.

### #82 — Hộ khẩu đã chuyển đi vẫn sửa được

- **Mức:** Trung bình. Người dùng phải chủ động sửa hộ đã chuyển đi mới gặp.
- **API:** `PATCH /households/{id}` trên hộ `MOVED_OUT`.
- **Mong đợi / thực tế:** contract yêu cầu `409`, thực tế trả `200` và ghi đè dữ liệu.
- **Ca:** IT-HH-07 trong `residency.test.js`. Ca thủ công: TC-HH-08.

### #83 — Chi tiết hộ khẩu trả cả nhân khẩu đã chuyển đi

- **Mức:** Cao. Sai contract làm màn Chi tiết hộ hiển thị sai số nhân khẩu.
- **API:** `GET /households/{id}`.
- **Mong đợi / thực tế:** `residents` chỉ gồm người `isActive = true`, thực tế trả cả người đã chuyển đi.
- **Ca:** IT-HH-04 trong `residency.test.js`. Ca thủ công: TC-RSD-05.

### #84 — Cả hộ chuyển đi nhưng nhân khẩu vẫn đang cư trú

- **Mức:** Cao. Sai thống kê nhân khẩu và file xuất cho cơ quan chức năng.
- **API:** `PATCH /households/{id}` với `status: MOVED_OUT`.
- **Mong đợi:** mọi nhân khẩu chuyển `MOVED_OUT`, `isActive = false`, mỗi người có biến động `MOVE_OUT`, trong cùng transaction (NFR-04).
- **Thực tế:** nhân khẩu vẫn `PERMANENT`, `isActive = true`, không có biến động.
- **Ca:** IT-HH-10 trong `residency.test.js`. Ca thủ công: TC-HH-07, TC-EXP-02.

### #85 — Lịch sử nộp phí của hộ trả object thay vì mảng

- **Mức:** Cao. Sai contract làm tab Lịch sử nộp phí trống.
- **API:** `GET /households/{id}/payment-history`.
- **Mong đợi / thực tế:** `data` là mảng phiếu thu, phân trang ở `meta`. Thực tế `data = { household, payments }` (`payment.controller.js:31`).
- **Ca:** IT-HIST-01 trong `finance.test.js`. Ca thủ công: TC-HIS-02.

### #86 — Phản hồi sau khi thu tiền trả số đã thu cũ

- **Mức:** Cao. Màn thu tiền hiện công nợ chưa giảm cho tới khi tải lại.
- **API:** `POST /payments`.
- **Mong đợi / thực tế:** thu 500.000 cho hóa đơn chưa nộp thì `invoice.paidAmount = 500000` và `PARTIAL`. Thực tế trả số trước khi cộng (0).
- **Ca:** IT-PAY-02 trong `finance.test.js`. Ca thủ công: TC-PAY-02.

---

## 3. Cập nhật khi sửa lỗi

Khi một lỗi được sửa:

1. Người sửa merge PR có `Fixes #<số>`. Issue tự đóng.
2. Ca giữ lỗi chuyển đỏ, người sửa đổi `test.failing` thành `test` (hoặc xóa `test.fail()` ở E2E).
3. TV6 chạy lại bộ test, cập nhật cột Trạng thái ở mục 1, mục 5 `tests/TRACEABILITY_MATRIX.md` và Regression Checklist.
