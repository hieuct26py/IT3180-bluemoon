# CHECKLIST GIAO NỘP — BLUEMOON

| Thuộc tính         | Thông tin                                                         |
| ------------------ | ----------------------------------------------------------------- |
| **Người theo dõi** | **TV6** — QA Automation & PM                                      |
| **Nguồn**          | 15 đầu mục giao nộp, mục 3.1 `IT3180_BlueMoon_KeHoach_ChiTiet.md` |
| **Đối chiếu**      | Nhánh `main` và các PR đang mở trên GitHub, ngày 24/12/2026       |

**Ký hiệu:** ✅ đã có trên `main` · 🔄 đã làm, đang chờ merge PR · ⚠️ có nhưng còn thiếu một phần · ⬜ chưa có

Mỗi lần có PR merge, TV6 cập nhật cột Trạng thái. Trước khi nộp, mọi dòng phải là ✅.

---

## 1. Tài liệu phân tích, thiết kế

| STT | Đầu mục               | Vị trí trong repo                                                      | Chủ trì | Trạng thái | Còn thiếu                                                                                                    |
| --: | --------------------- | ---------------------------------------------------------------------- | ------- | :--------: | ------------------------------------------------------------------------------------------------------------ |
|   1 | Product Vision, SRS   | `docs/PRODUCT_VISION.md`, `docs/SRS.md`                                | TV2     |     ✅     | SRS còn ghi 59 API, số đúng là 61 + health (vấn đề số 6 trong `docs/USER_STORIES.md`)                        |
|   2 | Product Backlog       | `docs/PRODUCT_BACKLOG.md`                                              | TV5     |     ✅     |                                                                                                              |
|   3 | Sprint Backlogs       | `docs/sprint-1/SPRINT1_BACKLOG.md`, `docs/sprint-2/SPRINT2_BACKLOG.md` | TV6     |     🔄     | Sprint 2 ở PR #75. Ngày bắt đầu và ngày Sprint Review của cả 2 Sprint còn để `__/__/2026`                    |
|   4 | User Stories          | `docs/USER_STORIES.md`                                                 | TV6     |     🔄     | Cập nhật trạng thái v2 (US-46 → 55) ở PR #75                                                                 |
|   5 | Prototype / Wireframe | `docs/wireframes/`                                                     | TV4     |     ⚠️     | 14 màn của TV4 đã có trên `main` (PR #73). Thiếu 14 màn còn lại của TV5 (Cư dân, Thống kê, v2) và link Figma |
| 6.1 | Use Case Diagram      | `docs/diagrams/use-cases.md`, `01…04-*.puml/.svg`                      | TV4     |     ✅     |                                                                                                              |
| 6.2 | Activity Diagram      | `docs/diagrams/activity-diagrams.md`                                   | TV5     |     ✅     |                                                                                                              |
| 6.3 | Class Diagram         | `docs/diagrams/class-diagram.md`                                       | TV3     |     ✅     |                                                                                                              |
| 6.4 | Sequence Diagram      | `docs/diagrams/sequence-diagrams.md`                                   | TV3     |     ✅     |                                                                                                              |
| 6.5 | Component Diagram     | `docs/diagrams/component-diagram.md`, `.png`                           | TV1     |     ✅     |                                                                                                              |
| 6.6 | Deployment Diagram    | `docs/diagrams/deployment-diagram.md`, `.png`                          | TV1     |     ✅     |                                                                                                              |
|   7 | Database ERD          | `docs/diagrams/erd.md`, `erd-v1.png`, `erd-v2.png`                     | TV2     |     ✅     | ERD ghi 15 bảng, khớp `schema.prisma`. Chỉ file kế hoạch còn ghi 16 bảng                                     |
|  10 | 5 Design Patterns     | `docs/DESIGN_PATTERNS.md`, `docs/ARCHITECTURE.md`                      | TV3     |     ✅     |                                                                                                              |

## 2. Kiểm thử

| STT | Đầu mục               | Vị trí trong repo                                                                                | Chủ trì   | Trạng thái | Còn thiếu                                                                                                                            |
| --: | --------------------- | ------------------------------------------------------------------------------------------------ | --------- | :--------: | ------------------------------------------------------------------------------------------------------------------------------------ |
| 8.1 | Test Plan             | `tests/TEST_PLAN.md`                                                                             | TV6       |     🔄     | Bản 1.1 (RBAC 62 API khớp code) ở PR #75                                                                                             |
| 8.2 | Functional Test Case  | `backend/tests/unit/` (54 file), `tests/manual/MANUAL_TEST_CASES.md`                             | TV3 / TV6 |     🔄     | Unit BE ✅. 133 ca thủ công ở PR #77                                                                                                 |
| 8.3 | UI Test Case          | `frontend/src/__tests__/` (31 file), `tests/manual/MANUAL_TEST_CASES.md`                         | TV4 / TV6 |     🔄     | Vitest ✅. Ca giao diện thủ công ở PR #77                                                                                            |
| 8.4 | Integration Test      | `backend/tests/integration/` (11 file, 427 ca)                                                   | TV6       |     🔄     | 5 file Auth, Tài khoản, Nhật ký ✅. 6 file Cư dân, Tài chính, Thống kê, v2, RBAC, hiệu năng ở PR #76. Sửa guard DIRECT_URL ở PR #74  |
| 8.5 | Test Scenario (E2E)   | `tests/e2e/`                                                                                     | TV6       |     🔄     | 4 luồng Playwright đạt trên máy local, nhánh `test/e2e-playwright` (chờ tạo PR). Phát hiện BUG-E2E-01. Còn chạy lại trên link deploy |
| 8.6 | Test Data             | `backend/prisma/seed.js`, `frontend/src/mocks/`, `backend/tests/integration/helpers/fixtures.js` | TV6 / TV2 |     ✅     | Test Plan đã sửa đường dẫn fixtures thành `helpers/` (PR #75)                                                                        |
| 9.1 | Test Execution Report | `tests/reports/`                                                                                 | TV6       |     ⬜     | E2E đã có kết quả. Chờ kết quả chạy thủ công                                                                                         |
| 9.2 | Bug Report            | `tests/reports/`                                                                                 | TV6       |     ⬜     | 6 lỗi BUG-IT, issue #55 và BUG-E2E-01 đều có ca tự động tái hiện. Cần tạo GitHub Issue cho 6 lỗi BUG-IT và BUG-E2E-01                |
| 9.3 | Evidence              | `tests/reports/`                                                                                 | TV6       |     ⬜     | Ảnh CI xanh, log Supertest, Vitest, ảnh chạy thủ công và E2E                                                                         |
| 9.4 | Regression Checklist  | `tests/reports/`                                                                                 | TV6       |     ⬜     | Chạy sau code freeze                                                                                                                 |

## 3. Sản phẩm và nghiệm thu

|  STT | Đầu mục                         | Vị trí / bằng chứng                                                 | Chủ trì  | Trạng thái | Còn thiếu                                                                                                               |
| ---: | ------------------------------- | ------------------------------------------------------------------- | -------- | :--------: | ----------------------------------------------------------------------------------------------------------------------- |
| 11.1 | Traceability Matrix             | `tests/TRACEABILITY_MATRIX.md`                                      | TV6      |     🔄     | PR #78. Cột E2E đã điền. Cột kết quả thủ công điền sau khi chạy                                                         |
| 11.2 | Deployment Guide                | `README.md` (mục triển khai), `docs/diagrams/deployment-diagram.md` | TV1      |     ✅     |                                                                                                                         |
| 11.3 | Source + CI Build               | `.github/workflows/ci.yml`                                          | TV1      |     ✅     | Ảnh CI xanh của lần merge cuối đưa vào Evidence                                                                         |
| 11.4 | Môi trường deploy               | Vercel + Render + Supabase                                          | TV1, TV4 |     ⬜     | README vẫn là `https://<ten-app>.vercel.app`, `https://<ten-api>.onrender.com`. Chưa có link chạy thật                  |
| 11.5 | Database + tài khoản            | `backend/prisma/seed.js`, bảng tài khoản mẫu trong README           | TV2, TV1 |     ⚠️     | Đã có seed và 3 tài khoản mẫu. Cần chạy seed trên Supabase                                                              |
| 11.6 | Link demo live + tài khoản test | README                                                              | TV1, TV4 |     ⬜     | Phụ thuộc 11.4                                                                                                          |
|   12 | Hoàn thành US / PBI             | Sprint Backlog 1, 2                                                 | TV6      |     ⚠️     | Backend đủ 55 US. Frontend đủ 55 US sau khi merge PR #70 → #72. Còn 6 lỗi BUG-IT, issue #55 và BUG-E2E-01               |
|   13 | Tổng hợp kỹ thuật (sheet Excel) | File Checklist Excel                                                | TV1      |     ⬜     | TV6 cung cấp số liệu test từ Test Execution Report                                                                      |
|   14 | Slide trình bày (15–20 trang)   | `docs/slides/`                                                      | TV4      |     ⚠️     | Slide phần Thu phí của TV4 đã có trên `main` (PR #73). Chưa có bộ slide bảo vệ đầy đủ, chưa chốt người tổng hợp (S2-42) |
|   15 | Video demo (7–10 phút)          | Link video trong README                                             | TV6      |     ⬜     | TV6 viết kịch bản. Quay trên link deploy, cần 11.4                                                                      |

---

## 4. PR đang chờ merge

PR #70 → #73 của TV4 đã merge ngày 23/12/2026.

| PR  | Nội dung                                                         | Người tạo | Chờ review    | Đầu mục   |
| --- | ---------------------------------------------------------------- | --------- | ------------- | --------- |
| #74 | Chặn reset nhầm CSDL khi chạy Integration Test                   | TV6       | TV1, TV2, TV4 | 8.4       |
| #75 | Contract v2, Sprint 2 Backlog, Test Plan 1.1, User Stories       | TV6       | TV1, TV4      | 3, 4, 8.1 |
| #76 | Integration Test Cư dân, Tài chính, Thống kê, v2, RBAC           | TV6       | TV1, TV4      | 8.4       |
| #77 | 133 test case thủ công                                           | TV6       | TV4, TV1      | 8.2, 8.3  |
| #78 | Traceability Matrix, checklist giao nộp                          | TV6       | TV1, TV4      | 11.1      |
| —   | E2E Playwright 4 luồng (nhánh `test/e2e-playwright`, chờ tạo PR) | TV6       | TV1, TV4      | 8.5       |

## 5. Việc cần cả nhóm chốt

1. Ngày Sprint 1 Review, Sprint 2 Review và giờ code freeze.
2. Link deploy Vercel + Render, seed trên Supabase.
3. Người tổng hợp slide bảo vệ (S2-42).
4. Lỗi nào sửa trước code freeze: BUG-IT-01 (TV1), BUG-IT-02, 03, 04 (TV2), BUG-IT-05, 06 và issue #55 (TV3).
5. Wireframe 14 màn của TV5.
