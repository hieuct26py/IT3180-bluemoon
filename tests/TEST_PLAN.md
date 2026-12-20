# TEST PLAN — HỆ THỐNG QUẢN LÝ CHUNG CƯ & THU PHÍ BLUEMOON

| Thuộc tính        | Thông tin                                                                                          |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| **Người chủ trì** | **TV6** — QA Automation & PM                                                                       |
| **Người review**  | **TV1** (BE Lead), **TV4** (FE Lead)                                                               |
| **Phiên bản**     | 1.0, áp dụng cho Sprint 1 (v1.0). Cập nhật phần v2.0 ở Tuần 5                                      |
| **Tài liệu gốc**  | `docs/SRS.md`, `docs/USER_STORIES.md`, `docs/api/openapi.yaml`, `docs/sprint-1/SPRINT1_BACKLOG.md` |
| **Cập nhật**      | 20/12/2026                                                                                         |

---

## 1. Mục tiêu

1. Mọi API trả đúng dữ liệu, mã lỗi và phân quyền như `docs/api/openapi.yaml`, để Frontend chuyển từ Mock sang Backend thật mà không phải sửa code.
2. Các quy tắc nghiệp vụ quan trọng không bị sai: transaction khi tạo hộ, tách hộ, phát hành kỳ thu, thu phí và hủy phiếu; chống thu trùng bằng `Idempotency-Key`; công nợ được tính lại đúng sau khi hủy phiếu.
3. Mỗi PBI chỉ được tính là xong khi có kết quả kiểm thử chứng minh, đúng Definition of Done trong `docs/PRODUCT_BACKLOG.md`.
4. Có đủ số liệu cho 4 báo cáo kiểm thử sau mỗi Sprint: Test Execution, Bug, Evidence, Regression.

---

## 2. Phạm vi

### 2.1. Trong phạm vi

| Hạng mục              | Sprint 1 (v1.0)                                      | Sprint 2 (v2.0)                          |
| --------------------- | ---------------------------------------------------- | ---------------------------------------- |
| API                   | 51 API nghiệp vụ + `GET /api/health` (FR-01 → FR-20) | 10 API (FR-21 → FR-24)                   |
| Màn hình              | 24 màn (mục 9)                                       | 4 màn mới, nâng cấp Dashboard và Thu phí |
| Yêu cầu phi chức năng | NFR-01 → NFR-06, NFR-09 (mục 3.3)                    | Giống Sprint 1                           |
| Luồng đầu-cuối (E2E)  | Luồng 1 và 2 (mục 3.4)                               | Luồng 3 và 4                             |

**Tổng số API:** SRS đang ghi 59 vì bảng tổng hợp đếm phân hệ 2 là 16 và phân hệ 4 là 10. Danh sách chi tiết trong chính SRS có 17 và 11 API: thêm `GET /api/residents/history` và `GET /api/households/:id/payment-history`. Vì vậy số đúng là **61 API nghiệp vụ** (51 v1 + 10 v2), cộng `GET /api/health` là **62**. Test Plan dùng con số này, đề nghị TV1 chốt để sửa SRS và Product Backlog (vấn đề số 6 trong `docs/USER_STORIES.md`).

### 2.2. Ngoài phạm vi

- Kiểm thử tải và chịu tải lớn. Chỉ đo thời gian phản hồi theo NFR-06 trên dữ liệu seed.
- Kiểm thử xâm nhập chuyên sâu. Chỉ kiểm tra các điểm bảo mật trong NFR-01 → NFR-03.
- Trình duyệt ngoài Chrome và Edge bản mới.
- Code của thư viện bên thứ ba (Prisma, Express, React...).

---

## 3. Chiến lược kiểm thử

### 3.1. Các mức kiểm thử

| Mức                     | Công cụ                                   | Người viết    | Đối tượng                                                           | Khi nào chạy                                |
| ----------------------- | ----------------------------------------- | ------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| Unit Test Backend       | Jest                                      | TV1, TV2, TV3 | Service, Strategy, Validator, Observer (mock repository)            | Mỗi PR, trên CI                             |
| Component Test Frontend | Vitest + React Testing Library            | TV4, TV5      | Trang, form, hook, phân quyền hiển thị                              | Mỗi PR, trên CI                             |
| Contract Test Mock      | Vitest + MSW + Ajv                        | TV6           | Mock trong `frontend/src/mocks/` trả đúng schema của `openapi.yaml` | Mỗi lần sửa contract hoặc mock              |
| **Integration Test**    | **Jest + Supertest + PostgreSQL test DB** | **TV6**       | Toàn bộ API qua HTTP thật, database thật                            | Mỗi PR Backend khi CI có PostgreSQL (S1-07) |
| E2E Test                | Kịch bản trong `tests/e2e/`               | TV6           | 4 luồng liên phân hệ trên bản deploy                                | Cuối Tuần 4 và Tuần 7                       |
| Manual Test             | Test Case trong `tests/manual/`           | TV6           | Giao diện, responsive, các ca khó tự động                           | Trước Sprint Review                         |
| Regression              | Regression Checklist                      | TV6           | Toàn bộ chức năng đã xong                                           | Trước khi đóng v1.0 và v2.0                 |

### 3.2. Thiết kế Integration Test

Mỗi API có các nhóm ca sau. Nhóm nào không áp dụng thì bỏ.

| Nhóm              | Nội dung                                                                     | Ví dụ                                                      |
| ----------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Thành công        | Dữ liệu hợp lệ, đúng vai trò, kiểm tra cả dữ liệu trong database sau khi gọi | Tạo hộ khẩu thì có hộ, có chủ hộ, căn hộ chuyển `OCCUPIED` |
| `400`             | Thiếu trường, sai định dạng, sai kiểu, ID tham chiếu không tồn tại           | CCCD 7 số, `moveOutDate` trước `moveInDate`                |
| `401`             | Không có cookie, token hết hạn, tài khoản bị khóa                            | Gọi API sau khi `ADMIN` khóa tài khoản                     |
| `403`             | Từng vai trò không được phép (mục 8)                                         | `STAFF` tạo kỳ thu                                         |
| `404`             | ID đúng định dạng nhưng không tồn tại                                        | `GET /api/households/<uuid ngẫu nhiên>`                    |
| `409`             | Trùng giá trị duy nhất, vi phạm quy tắc trạng thái                           | Tách hộ có chủ hộ trong danh sách, chốt sổ kỳ đã chốt      |
| Quy tắc nghiệp vụ | Tính tiền, chuyển trạng thái, ghi Audit Log, ghi biến động                   | Thu 30k rồi 20k, hủy phiếu 30k thì còn nợ đúng             |

**Kiểm tra theo contract:** mọi phản hồi trong Integration Test được so với schema trong `openapi.yaml` bằng Ajv, giống cách đang kiểm tra Mock. Nếu Backend trả thiếu trường, sai tên trường hoặc sai định dạng (ví dụ ngày có kèm giờ) thì test đỏ và TV6 mở Bug trong ngày.

**Các ca đặc biệt bắt buộc có:**

- **Chống thu trùng (NFR-05):** gửi đồng thời 2 request cùng `Idempotency-Key` bằng `Promise.all`, kiểm tra chỉ có 1 phiếu và công nợ chỉ giảm 1 lần. Gửi lại cùng key sau khi đã ghi (giả lập mất phản hồi). Gửi cùng key nhưng khác nội dung thì nhận `409`.
- **Transaction (NFR-04):** làm lỗi ở bước giữa (ví dụ CCCD trùng ở người thứ hai khi tách hộ) rồi kiểm tra database không bị ghi dở.
- **Hoàn nguyên công nợ:** hóa đơn có nhiều phiếu, hủy một phiếu, các phiếu còn lại giữ nguyên.
- **Soft-Disable (NFR-02):** khóa tài khoản đang có phiên, request kế tiếp nhận `401 ACCOUNT_DISABLED`, refresh cũng bị từ chối.

### 3.3. Yêu cầu phi chức năng

| NFR                         | Cách kiểm tra                                                                                 | Mức                        |
| --------------------------- | --------------------------------------------------------------------------------------------- | -------------------------- |
| NFR-01 Mật khẩu và token    | Cookie có `HttpOnly`, phản hồi không có `passwordHash`, mật khẩu trong database đã băm        | Integration                |
| NFR-02 RBAC, khóa tài khoản | Ma trận mục 8: mỗi API × chưa đăng nhập × 3 vai trò                                           | Integration                |
| NFR-03 Bảo mật HTTP         | Có header của `helmet`, CORS chỉ nhận domain cấu hình, `429` khi đăng nhập quá 15 lần/15 phút | Integration                |
| NFR-04 Transaction          | Ca làm lỗi giữa chừng (mục 3.2)                                                               | Integration                |
| NFR-05 Chống trùng          | Ca gửi đồng thời cùng key (mục 3.2)                                                           | Integration                |
| NFR-06 Hiệu năng            | API dưới 500ms, xuất báo cáo 500 hộ dưới 3 giây, đo trên dữ liệu seed                         | Integration (đo thời gian) |
| NFR-09 Giao diện            | Tiếng Việt, hiển thị đúng ở Desktop 1440px, Tablet 768px, Mobile 375px                        | Manual                     |

### 3.4. Luồng E2E

| #   | Luồng                                                                                                                                                  | Sprint | Phân hệ    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ---------- |
| 1   | `ADMIN` cấp tài khoản `STAFF` → `STAFF` tạo hộ khẩu, thêm nhân khẩu → khai báo tạm vắng → xuất dữ liệu cơ quan chức năng                               | 1      | P1, P2     |
| 2   | `ACCOUNTANT` tạo kỳ thu → phát hành hóa đơn → thu một phần, gửi trùng key → thu nốt → hủy một phiếu → chốt sổ → xuất sổ Excel → Dashboard đúng số liệu | 1      | P3, P4, P5 |
| 3   | Đăng ký xe → tính phí gửi xe vào kỳ thu → thu tiền gộp                                                                                                 | 2      | P6, P4     |
| 4   | Nhập bảng kê Điện–Nước–Internet → kiểm tra trước → xác nhận nhập → thu hộ → xuất bảng đối soát                                                         | 2      | P6, P4, P5 |

---

## 4. Môi trường kiểm thử

| Môi trường                              | Dùng cho                                 | Database                                                                                | Ghi chú                                                                                    |
| --------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Máy cá nhân                             | Unit, Integration khi viết test          | PostgreSQL riêng tên `bluemoon_test`, cấu hình trong `backend/.env.test` (không commit) | Không dùng chung database dev, vì test xóa và tạo lại dữ liệu                              |
| GitHub Actions                          | Unit, Component, Integration trên mỗi PR | PostgreSQL container                                                                    | Cần TV1 làm S1-07. Trước khi có, Integration Test chạy trên máy TV6 và đính kèm log vào PR |
| Bản deploy (Vercel + Render + Supabase) | E2E, Manual, kiểm tra cookie khác domain | Supabase                                                                                | Dùng tài khoản test, không có dữ liệu cá nhân thật                                         |

**Cách chạy Integration Test** (sẽ có sau S1-18):

1. `npx prisma migrate reset --force` trên `bluemoon_test` trước mỗi lần chạy.
2. Mỗi file test tự tạo dữ liệu cần dùng từ `backend/tests/fixtures/`, không phụ thuộc thứ tự chạy giữa các file.
3. Chạy tuần tự (`jest --runInBand`) vì các file dùng chung một database.

---

## 5. Dữ liệu kiểm thử

| Nguồn                     | Vị trí                     | Người phụ trách | Dùng cho                                               |
| ------------------------- | -------------------------- | --------------- | ------------------------------------------------------ |
| Fixtures Integration Test | `backend/tests/fixtures/`  | TV6             | Integration Test, mỗi file tự nạp dữ liệu nhỏ cần dùng |
| Mock MSW                  | `frontend/src/mocks/data/` | TV6             | Frontend làm song song, Contract Test Mock             |
| Seed                      | `backend/prisma/seed.js`   | TV1             | Môi trường dev, bản demo, đo hiệu năng                 |

- Toàn bộ là dữ liệu giả: họ tên mẫu, CCCD và số điện thoại không thuộc người thật.
- Tài khoản test cho cả 3 vai trò và 1 tài khoản bị khóa, mật khẩu chỉ dùng cho môi trường test.
- Số tiền là số nguyên VND, có đủ trường hợp hóa đơn `UNPAID`, `PARTIAL`, `PAID`, phiếu `COMPLETED` và `VOIDED`, kỳ `OPEN` và `CLOSED`.

---

## 6. Tiêu chí bắt đầu và kết thúc

### 6.1. Bắt đầu kiểm thử một nhóm API

- Contract của nhóm API đã có trong `openapi.yaml` trên `main`.
- Code Backend đã merge vào `main`, hoặc có PR để chạy thử trên nhánh đó.
- Unit Test của TV1–TV3 cho nhóm API đó chạy xanh.

### 6.2. Kết thúc Sprint

- 100% Integration Test của các API đã merge chạy xanh.
- 100% ô trong ma trận RBAC (mục 8) của API v1 có test và đạt.
- Không còn lỗi mức **Nghiêm trọng** hoặc **Cao** đang mở. Lỗi mức Trung bình và Thấp còn mở được ghi vào Bug Report và chuyển sang Sprint sau.
- E2E luồng của Sprint đó chạy đạt trên bản deploy.
- Có đủ 4 báo cáo trong `tests/reports/`.

---

## 7. Quản lý lỗi

- Ghi lỗi bằng GitHub Issue, gắn nhãn `bug` và nhãn mức độ, gán cho người phụ trách module.
- Nội dung bắt buộc: API hoặc màn hình, các bước tái hiện, kết quả mong đợi theo contract hoặc US, kết quả thực tế, log hoặc ảnh.
- PR sửa lỗi ghi `Fixes #<số issue>`. TV6 chạy lại test và đóng issue khi đạt.

| Mức          | Định nghĩa                                                     | Ví dụ                                   | Thời hạn sửa     |
| ------------ | -------------------------------------------------------------- | --------------------------------------- | ---------------- |
| Nghiêm trọng | Mất hoặc sai dữ liệu tiền, lộ dữ liệu, sai phân quyền          | Thu trùng phiếu, `STAFF` hủy được phiếu | Trong ngày       |
| Cao          | Chức năng chính không dùng được, sai contract làm Frontend lỗi | Sai tên trường trong phản hồi           | 2 ngày           |
| Trung bình   | Sai ở ca ít gặp, có cách làm khác                              | Thông báo lỗi sai câu chữ               | Trong Sprint     |
| Thấp         | Giao diện, chính tả                                            | Lệch căn lề trên Mobile                 | Khi có thời gian |

---

## 8. Ma trận phân quyền API × vai trò

**Ký hiệu:** ✅ được phép, `403` bị chặn vì sai vai trò, `401` chưa đăng nhập. Với `POST /api/auth/refresh`, "chưa đăng nhập" nghĩa là không có refresh token.

**Đối chiếu code:** quyền trong contract được so với `requireRole(...)` trong các file `backend/src/routes/*.routes.js` trên `main` và PR #38 (Thống kê), ngày 21/12/2026. **Tất cả API đã có code đều khớp contract, không có chỗ lệch.** Chỉ còn 2 API Xuất báo cáo chưa có code. Phần Thu phí đã merge ở PR #33: contract đổi theo code, trong đó `STAFF` được xem biên lai.

|   # | Method   | Endpoint                                  | FR    | Chưa đăng nhập | ADMIN | ACCOUNTANT | STAFF | Đối chiếu code (21/12)     |
| --: | -------- | ----------------------------------------- | ----- | :------------: | :---: | :--------: | :---: | -------------------------- |
|   1 | `GET`    | `/health`                                 | —     |       ✅       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   2 | `POST`   | `/auth/login`                             | FR-01 |       ✅       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   3 | `POST`   | `/auth/logout`                            | FR-01 |       ✅       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   4 | `POST`   | `/auth/refresh`                           | FR-01 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   5 | `GET`    | `/auth/me`                                | FR-02 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   6 | `PATCH`  | `/auth/change-password`                   | FR-02 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   7 | `PATCH`  | `/users/profile`                          | FR-02 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|   8 | `GET`    | `/users`                                  | FR-03 |      401       |  ✅   |    403     |  403  | Khớp (main)                |
|   9 | `POST`   | `/users`                                  | FR-03 |      401       |  ✅   |    403     |  403  | Khớp (main)                |
|  10 | `PATCH`  | `/users/{id}/role`                        | FR-03 |      401       |  ✅   |    403     |  403  | Khớp (main)                |
|  11 | `PATCH`  | `/users/{id}/status`                      | FR-03 |      401       |  ✅   |    403     |  403  | Khớp (main)                |
|  12 | `GET`    | `/audit-logs`                             | FR-04 |      401       |  ✅   |    403     |  403  | Khớp (main)                |
|  13 | `GET`    | `/apartments`                             | FR-05 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  14 | `POST`   | `/apartments`                             | FR-05 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  15 | `GET`    | `/households`                             | FR-06 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  16 | `POST`   | `/households`                             | FR-06 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  17 | `GET`    | `/households/{id}`                        | FR-06 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  18 | `PATCH`  | `/households/{id}`                        | FR-06 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  19 | `POST`   | `/households/{id}/split`                  | FR-07 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  20 | `PATCH`  | `/households/{id}/change-head`            | FR-08 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  21 | `GET`    | `/residents`                              | FR-09 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  22 | `POST`   | `/residents`                              | FR-09 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  23 | `PATCH`  | `/residents/{id}`                         | FR-09 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  24 | `DELETE` | `/residents/{id}`                         | FR-09 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  25 | `GET`    | `/residents/history`                      | FR-09 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  26 | `GET`    | `/residents/authority-export`             | FR-11 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  27 | `GET`    | `/temporary-residences`                   | FR-10 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  28 | `POST`   | `/temporary-residences`                   | FR-10 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  29 | `PATCH`  | `/temporary-residences/{id}`              | FR-10 |      401       |  ✅   |    403     |  ✅   | Khớp (main)                |
|  30 | `GET`    | `/fee-types`                              | FR-12 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  31 | `POST`   | `/fee-types`                              | FR-12 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  32 | `PATCH`  | `/fee-types/{id}`                         | FR-12 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  33 | `DELETE` | `/fee-types/{id}`                         | FR-12 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  34 | `GET`    | `/voluntary-campaigns`                    | FR-13 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  35 | `POST`   | `/voluntary-campaigns`                    | FR-13 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  36 | `GET`    | `/billing-periods`                        | FR-14 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  37 | `POST`   | `/billing-periods`                        | FR-14 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  38 | `POST`   | `/billing-periods/{id}/generate`          | FR-14 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  39 | `PATCH`  | `/billing-periods/{id}/close`             | FR-14 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  40 | `GET`    | `/invoices`                               | FR-14 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  41 | `GET`    | `/invoices/{id}`                          | FR-14 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  42 | `GET`    | `/payments`                               | FR-15 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  43 | `POST`   | `/payments`                               | FR-15 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  44 | `GET`    | `/payments/{id}/receipt`                  | FR-15 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  45 | `POST`   | `/payments/{id}/void`                     | FR-16 |      401       |  ✅   |     ✅     |  403  | Khớp (main)                |
|  46 | `GET`    | `/households/{id}/payment-history`        | FR-15 |      401       |  ✅   |     ✅     |  ✅   | Khớp (main)                |
|  47 | `GET`    | `/stats/dashboard`                        | FR-17 |      401       |  ✅   |     ✅     |  ✅   | Khớp (PR #38)              |
|  48 | `GET`    | `/stats/by-period`                        | FR-18 |      401       |  ✅   |     ✅     |  403  | Khớp (PR #38)              |
|  49 | `GET`    | `/stats/voluntary`                        | FR-18 |      401       |  ✅   |     ✅     |  403  | Khớp (PR #38)              |
|  50 | `GET`    | `/stats/debtors`                          | FR-19 |      401       |  ✅   |     ✅     |  ✅   | Khớp (PR #38)              |
|  51 | `GET`    | `/reports/export/monthly`                 | FR-20 |      401       |  ✅   |     ✅     |  403  | Chưa có code               |
|  52 | `GET`    | `/reports/export/voluntary`               | FR-20 |      401       |  ✅   |     ✅     |  403  | Chưa có code               |
|  53 | `GET`    | `/vehicles`                               | FR-21 |      401       |  ✅   |     ✅     |  ✅   | Sprint 2, chưa có contract |
|  54 | `POST`   | `/vehicles`                               | FR-21 |      401       |  ✅   |    403     |  ✅   | Sprint 2, chưa có contract |
|  55 | `PATCH`  | `/vehicles/{id}`                          | FR-21 |      401       |  ✅   |    403     |  ✅   | Sprint 2, chưa có contract |
|  56 | `DELETE` | `/vehicles/{id}`                          | FR-21 |      401       |  ✅   |    403     |  ✅   | Sprint 2, chưa có contract |
|  57 | `POST`   | `/billing-periods/{id}/calculate-parking` | FR-22 |      401       |  ✅   |     ✅     |  403  | Sprint 2, chưa có contract |
|  58 | `GET`    | `/utilities/template`                     | FR-23 |      401       |  ✅   |     ✅     |  403  | Sprint 2, chưa có contract |
|  59 | `POST`   | `/utilities/import/preview`               | FR-23 |      401       |  ✅   |     ✅     |  403  | Sprint 2, chưa có contract |
|  60 | `POST`   | `/utilities/import/commit`                | FR-23 |      401       |  ✅   |     ✅     |  403  | Sprint 2, chưa có contract |
|  61 | `GET`    | `/stats/v2-summary`                       | FR-24 |      401       |  ✅   |     ✅     |  403  | Sprint 2, chưa có contract |
|  62 | `GET`    | `/reports/export/utilities`               | FR-24 |      401       |  ✅   |     ✅     |  403  | Sprint 2, chưa có contract |

**Số ca kiểm thử phân quyền tối thiểu:** 59 API cần đăng nhập × 1 ca `401` + 43 ô `403` = **102 ca**, trong đó v1.0 là 49 + 34 = 83 ca.

---

## 9. Ma trận màn hình × vai trò

**Ký hiệu:** ✅ dùng đủ chức năng, 👁 chỉ xem (nút thêm, sửa, xóa bị ẩn), — không vào được (bị chuyển về trang chủ, không có trên Sidebar).

|   # | Màn hình                    | Route                       | ADMIN | ACCOUNTANT |          STAFF          | User Story         | FE       | Trạng thái 20/12                                                       |
| --: | --------------------------- | --------------------------- | :---: | :--------: | :---------------------: | ------------------ | -------- | ---------------------------------------------------------------------- |
|   1 | `LoginPage`                 | `/login`                    |  ✅   |     ✅     |           ✅            | US-01              | TV4      | Đã có trên `main`                                                      |
|   2 | `DashboardPage`             | `/`                         |  ✅   |     ✅     | 👁 KPI, không có biểu đồ | US-41, 42          | TV5      | Khung trên `main`, bản đủ ở nhánh `feat/fe-dashboard-authority-export` |
|   3 | `ProfileChangePasswordPage` |                             |  ✅   |     ✅     |           ✅            | US-04, 05          | TV4      | Chưa có                                                                |
|   4 | `UserManagementPage`        |                             |  ✅   |     —      |            —            | US-06 → 08         | TV4      | Chưa có                                                                |
|   5 | `AuditLogPage`              |                             |  ✅   |     —      |            —            | US-09              | TV4      | Chưa có                                                                |
|   6 | `ApartmentListPage`         | `/apartments`               |  ✅   |     👁      |           ✅            | US-10, 11          | TV5      | Đã có (PR #18)                                                         |
|   7 | `HouseholdListPage`         | `/households`               |  ✅   |     👁      |           ✅            | US-12, 13          | TV5      | Đã có (PR #18)                                                         |
|   8 | `HouseholdDetailPage`       | `/households/:id`           |  ✅   |     👁      |           ✅            | US-12, 14 → 16, 38 | TV5      | Đã có (PR #20)                                                         |
|   9 | `ResidentListPage`          | `/residents`                |  ✅   |     👁      |           ✅            | US-17 → 20         | TV5      | Đã có (PR #23)                                                         |
|  10 | `ResidentHistoryPage`       | `/residents/history`        |  ✅   |     ✅     |           ✅            | US-21              | TV5      | Đã có (PR #23)                                                         |
|  11 | `TemporaryResidencePage`    | `/temporary-residences`     |  ✅   |     👁      |           ✅            | US-22, 23          | TV5      | Đã có (PR #25)                                                         |
|  12 | `AuthorityExportPage`       | `/reports/authority`        |  ✅   |     —      |           ✅            | US-24              | TV5      | Nhánh `feat/fe-dashboard-authority-export`                             |
|  13 | `FeeTypeListPage`           |                             |  ✅   |     ✅     |            👁            | US-25, 26          | TV4      | Chưa có                                                                |
|  14 | `FeeRateHistoryPage`        |                             |  ✅   |     ✅     |            —            | US-27              | TV4      | Chưa có, chờ chốt API                                                  |
|  15 | `VoluntaryCampaignPage`     |                             |  ✅   |     ✅     |            —            | US-28, 29          | TV4      | Chưa có                                                                |
|  16 | `BillingPeriodListPage`     |                             |  ✅   |     ✅     |            👁            | US-30              | TV4      | Chưa có                                                                |
|  17 | `BillingPeriodDetailPage`   |                             |  ✅   |     ✅     |            👁            | US-31, 33          | TV4      | Chưa có                                                                |
|  18 | `InvoiceDetailPage`         |                             |  ✅   |     ✅     |            👁            | US-32              | TV4      | Chưa có                                                                |
|  19 | `PaymentCollectionPage`     |                             |  ✅   |     ✅     |            —            | US-34 → 36         | TV4      | Có hook chống gửi trùng (PR #28), chưa có màn                          |
|  20 | `ReceiptPrintPage`          |                             |  ✅   |     ✅     |            —            | US-37              | TV4      | Chưa có                                                                |
|  21 | `PaymentHistoryPage`        |                             |  ✅   |     ✅     |            👁            | US-38              | TV4      | Chưa có                                                                |
|  22 | `VoidPaymentPage`           |                             |  ✅   |     ✅     |            —            | US-39, 40          | TV4      | Chưa có                                                                |
|  23 | `DebtLookupPage`            | `/debt-lookup`              |  ✅   |     ✅     |           ✅            | US-43              | TV5      | Trang tạm trên `main`                                                  |
|  24 | `ReportExportPage`          | `/reports/export`           |  ✅   |     ✅     |            —            | US-44, 45          | TV5      | Trang tạm trên `main`                                                  |
|  25 | `VehicleManagementPage`     | `/vehicles`                 |  ✅   |     👁      |           ✅            | US-46, 47          | TV5      | Trang tạm, v2.0                                                        |
|  26 | `ParkingFeeSummaryPage`     | `/parking-fees`             |  ✅   |     ✅     |            —            | US-49              | TV5      | Trang tạm, v2.0                                                        |
|  27 | `UtilityImportPage`         | `/utilities/import`         |  ✅   |     ✅     |            —            | US-50 → 52         | TV4, TV5 | Trang tạm, v2.0                                                        |
|  28 | `UtilityReconciliationPage` | `/utilities/reconciliation` |  ✅   |     ✅     |            —            | US-54, 55          | TV5      | Trang tạm, v2.0                                                        |

Các route đã có trên `main` dùng đúng vai trò như bảng (đối chiếu `frontend/src/App.jsx`). Màn hình chưa có route sẽ được kiểm tra khi TV4 merge.

---

## 10. Kế hoạch theo tuần

| Tuần | Việc kiểm thử                                                                                                         | Sprint Backlog             |
| ---- | --------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 2    | Test Plan, ma trận RBAC, Postman Collection; khung Supertest và Fixtures; Integration Test Auth, Tài khoản, Audit Log | S1-16, S1-17, S1-18, S1-35 |
| 3    | Integration Test Cư dân, Khoản thu, Kỳ thu, Thu phí; mở Bug khi lệch contract                                         | S1-47, S1-58               |
| 4    | Integration Test Thống kê, Xuất báo cáo; E2E luồng 1, 2 trên bản deploy; Manual Test Case; 4 báo cáo Sprint 1         | S1-63, S1-66, S1-67, S1-68 |
| 5–7  | Contract và Mock v2; Manual Test Case v2; Integration Test v2; E2E luồng 3, 4                                         | Sprint 2 Backlog           |
| 8    | Regression v2.0, 4 báo cáo cuối kỳ, Traceability Matrix                                                               | Sprint 2 Backlog           |

---

## 11. Rủi ro kiểm thử

| #   | Rủi ro                                                                                                                                        | Ảnh hưởng                                                   | Hướng xử lý                                                                                                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Giới hạn **15 request / 15 phút** dùng chung cho đăng nhập và đổi mật khẩu                                                                    | Integration Test đăng nhập nhiều lần sẽ bị `429` giữa chừng | Mỗi file test tạo app mới nên có bộ đếm riêng. Đăng nhập một lần cho mỗi vai trò rồi dùng lại cookie. Riêng ca kiểm tra `429` đặt ở file riêng. Nếu vẫn vướng, đề nghị TV1 cho chỉnh giới hạn bằng biến môi trường khi `NODE_ENV=test` |
| 2   | CI chưa có PostgreSQL (S1-07)                                                                                                                 | Integration Test chưa chặn được PR lỗi                      | TV6 chạy trên máy và đính kèm log vào PR cho đến khi có S1-07                                                                                                                                                                          |
| 3   | Code Backend viết trước contract                                                                                                              | Lệch trường, lệch định dạng ngày như ở Hộ khẩu              | Kiểm tra schema bằng Ajv trong mọi Integration Test                                                                                                                                                                                    |
| 4   | Thu phí đã merge (PR #33) nhưng còn 2 chỗ lệch contract: lịch sử nộp của hộ trả object thay vì mảng, phản hồi sau khi thu trả `paidAmount` cũ | Tab lịch sử nộp phí trống khi chạy với Backend thật         | Đã báo TV3. Integration Test Thu phí viết theo contract, giữ 2 ca này bằng `test.failing` cho đến khi sửa                                                                                                                              |
| 5   | Test dùng chung database nên dữ liệu file trước ảnh hưởng file sau                                                                            | Test lúc đạt lúc không                                      | Reset database trước khi chạy, mỗi file tự tạo dữ liệu, chạy tuần tự                                                                                                                                                                   |
| 6   | Cookie khác domain giữa Vercel và Render                                                                                                      | Bản deploy không giữ được phiên                             | Kiểm tra `SameSite`, `Secure`, CORS ngay khi có bản deploy đầu tiên                                                                                                                                                                    |

---

## 12. Sản phẩm bàn giao

| Sản phẩm                                                          | Vị trí                                      | Khi nào                 |
| ----------------------------------------------------------------- | ------------------------------------------- | ----------------------- |
| Test Plan (tài liệu này)                                          | `tests/TEST_PLAN.md`                        | Tuần 2, cập nhật Tuần 5 |
| Postman Collection                                                | `docs/api/bluemoon.postman_collection.json` | Tuần 2, cập nhật Tuần 5 |
| Integration Test                                                  | `backend/tests/integration/*.it.test.js`    | Tuần 2 → 7              |
| Fixtures                                                          | `backend/tests/fixtures/`                   | Tuần 2                  |
| E2E                                                               | `tests/e2e/`                                | Tuần 4 và 7             |
| Manual Test Case (≥ 80 ca)                                        | `tests/manual/`                             | Tuần 4 và 7             |
| Test Execution Report, Bug Report, Evidence, Regression Checklist | `tests/reports/`                            | Tuần 4 và 8             |
| Traceability Matrix                                               | `tests/TRACEABILITY_MATRIX.md`              | Tuần 8                  |
