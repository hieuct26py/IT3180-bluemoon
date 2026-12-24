# TEST EXECUTION REPORT — BLUEMOON v1.0 + v2.0

| Thuộc tính       | Thông tin                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Người viết**   | **TV6** — QA Automation & PM                                                                                        |
| **Người review** | **TV1** (BE Lead), **TV4** (FE Lead)                                                                                |
| **Kế hoạch gốc** | `tests/TEST_PLAN.md` 1.1, `tests/TRACEABILITY_MATRIX.md`                                                            |
| **Phạm vi**      | 55 User Story (US-01 → US-55), 61 API nghiệp vụ + `GET /api/health`, 10 NFR                                         |
| **Ngày chạy**    | 24/12/2026, Sprint 2 (21/12 → 25/12/2026). Code freeze 24:00 ngày 24/12/2026                                        |
| **Mã nguồn**     | `main` tại `43692f3` (đã có PR #70 → #73), cộng các nhánh test đang chờ merge: PR #74, #76, #79                     |
| **Bằng chứng**   | `tests/reports/EVIDENCE.md`, log trong `tests/reports/evidence/test-logs/`, ảnh trong `tests/reports/evidence/e2e/` |

---

## 1. Tóm tắt

| Cấp kiểm thử          | Công cụ                       | File |        Ca |       Đạt |   Lỗi | Ghi chú                                                           |
| --------------------- | ----------------------------- | ---: | --------: | --------: | ----: | ----------------------------------------------------------------- |
| Unit Test Backend     | Jest                          |   55 |       320 |       320 |     0 | TV1, TV2, TV3 viết, `backend/tests/unit/`                         |
| Unit/UI Test Frontend | Vitest + Testing Library      |   34 |       289 |       289 |     0 | TV4, TV5 viết, `frontend/src/__tests__/`                          |
| Integration Test      | Jest + Supertest + PostgreSQL |   11 |       427 |       427 |     0 | 9 ca từng giữ lỗi đã đổi lại thành ca thường sau khi lỗi được sửa |
| E2E Test              | Playwright, Chromium          |    4 |         5 |         5 |     0 | 4 luồng và ca E2E-04b (lỗi #80 đã sửa) đều đạt                    |
| Test case thủ công    | Theo `tests/manual/`          |    1 |       133 |         — |     — | Đang chạy, kết quả cập nhật vào mục 5                             |
| CI (GitHub Actions)   | `ci.yml`                      |    — |         — |         — |     — | Lần chạy cuối trên `main` và các PR vào `main` đều xanh (mục 6)   |
| **Tổng ca tự động**   |                               |  104 | **1.041** | **1.041** | **0** |                                                                   |

**Kết luận:** toàn bộ 1.041 ca tự động đạt. Kiểm thử phát hiện **8 lỗi backend** (#55, #80 → #86). TV1 đã sửa cả 8 lỗi trong PR #88 → #91 ngày 24/12/2026, các issue đã đóng, ca tái hiện chạy lại đều đạt. Chi tiết trong `tests/reports/BUG_REPORT.md`.

**Ca giữ lỗi:** trong quá trình kiểm thử, lỗi mới phát hiện được giữ bằng `test.failing` (Jest) hoặc `test.fail()` (Playwright) để ca báo đỏ khi lỗi được sửa. Sau PR #88 → #91, cả 9 ca này đã đổi lại thành ca thường, hiện không còn ca giữ lỗi nào.

---

## 2. Độ phủ mã (coverage)

| Bộ test               | Statements | Branches | Functions |  Lines | Phạm vi đo                       |
| --------------------- | ---------: | -------: | --------: | -----: | -------------------------------- |
| Unit Test Backend     |     86,65% |   68,40% |    77,89% | 86,77% | `backend/src/**` trừ `server.js` |
| Integration Test      |     86,03% |   63,36% |    79,91% | 86,20% | `backend/src/**`                 |
| Unit/UI Test Frontend |     77,91% |   75,74% |    77,82% | 77,91% | `frontend/src/**` (v8)           |

Test Plan không đặt ngưỡng coverage. Branches của backend thấp hơn statements vì nhiều nhánh xử lý lỗi hạ tầng (mất kết nối CSDL, lỗi ghi file Excel) không tái hiện được trong môi trường test.

---

## 3. Kết quả theo file

### 3.1. Integration Test (`backend/tests/integration/`)

| File                      |  Ca | Đạt | Nội dung                                                                                |
| ------------------------- | --: | --: | --------------------------------------------------------------------------------------- |
| `auth.test.js`            |  14 |  14 | Đăng nhập, refresh token, đăng xuất, phiên                                              |
| `auth-password.test.js`   |   7 |   7 | Đổi mật khẩu, thu hồi phiên cũ (IT-PWD-05 tái hiện lỗi #81, đã sửa)                     |
| `auth-rate-limit.test.js` |   3 |   3 | Giới hạn số lần đăng nhập, đổi mật khẩu                                                 |
| `users.test.js`           |  52 |  52 | Tài khoản BQT, vai trò, Soft-Disable, hồ sơ                                             |
| `auditLogs.test.js`       |  12 |  12 | Nhật ký kiểm toán                                                                       |
| `residency.test.js`       |  41 |  41 | Căn hộ, hộ khẩu, nhân khẩu, tạm trú, xuất dữ liệu (3 ca tái hiện lỗi #82 → #84, đã sửa) |
| `finance.test.js`         |  40 |  40 | Khoản thu, kỳ thu, hóa đơn, thu phí, hủy phiếu (2 ca tái hiện lỗi #85, #86, đã sửa)     |
| `statsReports.test.js`    |  11 |  11 | Dashboard, thống kê, công nợ, xuất Excel/CSV                                            |
| `v2.test.js`              |  36 |  36 | Gửi xe, thu hộ, đối soát (3 ca tái hiện lỗi #55, đã sửa)                                |
| `rbac.test.js`            | 201 | 201 | 49 API nghiệp vụ × mọi vai trò: `401`, `403`, phản hồi đúng schema                      |
| `performance.test.js`     |  10 |  10 | NFR-06: 8 API dưới 500ms, xuất Excel dưới 3 giây                                        |

### 3.2. E2E Test (`tests/e2e/specs/`)

| Mã      | Luồng                                                                                                       | US                                    | Kết quả              |
| ------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------- | -------------------- |
| E2E-01  | ADMIN cấp tài khoản STAFF → tạo hộ khẩu, nhân khẩu → tạm vắng → xuất dữ liệu cơ quan chức năng              | US-01, 07, 13, 18, 22, 24             | Đạt (15,4 giây)      |
| E2E-02  | Kỳ thu → phát hành → thu một phần, bấm xác nhận 2 lần → thu nốt → hủy phiếu → chốt sổ → xuất sổ → Dashboard | US-30, 31, 33, 34, 35, 37, 39, 41, 44 | Đạt (11,1 giây)      |
| E2E-03  | Đăng ký xe → tính phí gửi xe vào kỳ thu → thu gộp một lần                                                   | US-46, 48, 49, 53                     | Đạt (8,3 giây)       |
| E2E-04  | Tải mẫu → tải lên bảng kê → xem trước → phát hành → thu hộ → đối soát, xuất Excel                           | US-50 → 55                            | Đạt (8,1 giây)       |
| E2E-04b | Bảng kê chuyển "đã thu hộ" sau khi hóa đơn thu đủ                                                           | US-54, 55                             | Đạt (lỗi #80 đã sửa) |

E2E chạy ở 2 chế độ, cả hai đều 5/5: nạp lại seed trước mỗi luồng, và một lần seed cho cả 4 luồng.

### 3.3. Unit Test

- Backend: 55 file theo module (billing 15, households 6, middlewares 6, residents 4, events 4, reports 3, stats 3, các module khác 14), 320/320 đạt. Log: `evidence/test-logs/unit-backend.txt`.
- Frontend: 34 file (trang, component, hook, client API), 289/289 đạt. Log: `evidence/test-logs/vitest-frontend.txt`.

---

## 4. Lỗi phát hiện

| Mức (Test Plan mục 7) | Số lỗi | Issue                                 |
| --------------------- | -----: | ------------------------------------- |
| Nghiêm trọng          |      1 | #55                                   |
| Cao                   |      5 | #80, #83, #84, #85, #86               |
| Trung bình            |      2 | #81, #82                              |
| Thấp                  |      0 |                                       |
| **Tổng**              |  **8** | Tất cả đã sửa và đóng ngày 24/12/2026 |

Phát hiện theo cấp: Integration Test 6 lỗi (#81 → #86), E2E 1 lỗi (#80). Lỗi #55 do thành viên nhóm phát hiện khi review, TV6 viết 3 ca IT tái hiện. Lỗi #80 chỉ lộ ra khi đi trọn luồng thu hộ trên giao diện, Integration Test từng API riêng lẻ không bắt được.

---

## 5. Test case thủ công

133 ca trong `tests/manual/MANUAL_TEST_CASES.md`: 75 ca ưu tiên Cao, 53 ca TB, 5 ca Thấp. Vòng 1 thực hiện ngày 24/12/2026 theo thứ tự ưu tiên Cao → TB → Thấp, trên máy local với dữ liệu seed.

| Ưu tiên  | Số ca | Đạt | Lỗi | Chặn | Chưa chạy |
| -------- | ----: | --: | --: | ---: | --------: |
| Cao      |    75 |     |     |      |        75 |
| TB       |    53 |     |     |      |        53 |
| Thấp     |     5 |     |     |      |         5 |
| **Tổng** |   133 |     |     |      |       133 |

_Bảng được cập nhật khi vòng 1 chạy xong._

---

## 6. CI

`.github/workflows/ci.yml` có 3 job, chạy trên mọi PR vào `main` và mọi lần push lên `main`:

- **Backend Check & Unit Tests:** `prisma validate`, ESLint, Prettier, Unit Test.
- **Backend Integration Tests (PostgreSQL 15):** migrate, seed, Integration Test.
- **Frontend Check & Tests:** Vitest, `vite build`.

| Nhánh                          | Commit    | Kết quả | Lần chạy                                                               |
| ------------------------------ | --------- | ------- | ---------------------------------------------------------------------- |
| `main`                         | `43692f3` | Xanh    | https://github.com/hieuct26py/IT3180-bluemoon/actions/runs/51385251099 |
| `test/it-env-guard` (#74)      | `528f7cb` | Xanh    | https://github.com/hieuct26py/IT3180-bluemoon/actions/runs/51366921305 |
| `docs/api-contract-v2` (#75)   | `db72d9b` | Xanh    | https://github.com/hieuct26py/IT3180-bluemoon/actions/runs/51394888372 |
| `docs/manual-test-cases` (#77) | `cfee14e` | Xanh    | https://github.com/hieuct26py/IT3180-bluemoon/actions/runs/51375154334 |
| `test/e2e-playwright` (#79)    | `c7d2bea` | Xanh    | https://github.com/hieuct26py/IT3180-bluemoon/actions/runs/51394549452 |

PR #76 và #78 nhắm vào nhánh của PR khác (#75, #77) nên CI không tự chạy. CI chạy khi các PR đó được đổi đích về `main` lúc merge.

---

## 7. Đối chiếu tiêu chí kết thúc Sprint (Test Plan mục 6.2)

| Tiêu chí                                         | Kết quả                                                                        | Đạt?         |
| ------------------------------------------------ | ------------------------------------------------------------------------------ | ------------ |
| 100% Integration Test của API đã merge chạy xanh | 427/427, phủ 61/61 API nghiệp vụ                                               | Đạt          |
| 100% ô ma trận RBAC của API v1 có test và đạt    | `rbac.test.js` 201 ca, 59/59 API cần đăng nhập có ca `401`/`403`               | Đạt          |
| Không còn lỗi Nghiêm trọng hoặc Cao đang mở      | 8/8 lỗi đã sửa và đóng (PR #88 → #91), không còn lỗi mở                        | Đạt          |
| E2E luồng của Sprint chạy đạt trên bản deploy    | 4/4 luồng đạt trên máy local. Nhóm chưa có môi trường deploy                   | **Một phần** |
| Có đủ 4 báo cáo trong `tests/reports/`           | Test Execution, Bug Report, Evidence. Regression Checklist làm sau code freeze | **Một phần** |

---

## 8. Ngoài phạm vi và hạn chế

- **Bản deploy:** chưa có link Vercel + Render, nên không chạy được E2E trên deploy, TC-UI-08 (NFR-06 đo trên server thật), kiểm tra NFR-10 và cookie khác domain. NFR-06 chỉ có số đo trên máy local (`performance.test.js`).
- **Trình duyệt:** E2E chỉ chạy trên Chromium. Firefox và Safari chưa kiểm thử.
- **Dữ liệu lớn:** NFR-06 đo trên dữ liệu seed. Chưa đo với 500 hộ.
- **Mock v2:** MSW chỉ có handler cho API v1. Màn hình v2 được phát triển trực tiếp với backend thật nên không dùng mock.
