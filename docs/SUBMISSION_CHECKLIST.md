# CHECKLIST GIAO NỘP — BLUEMOON

| Thuộc tính         | Thông tin                                                         |
| ------------------ | ----------------------------------------------------------------- |
| **Người theo dõi** | **TV6** — QA Automation & PM                                      |
| **Nguồn**          | 15 đầu mục giao nộp, mục 3.1 `IT3180_BlueMoon_KeHoach_ChiTiet.md` |
| **Đối chiếu**      | Nhánh `main` và các PR trên GitHub, ngày 24/12/2026 (13:30)       |

**Ký hiệu:** ✅ đã có trên `main` · 🔄 đã làm, đang chờ merge PR · ⚠️ có nhưng còn thiếu một phần · ⬜ chưa có

Mỗi lần có PR merge, TV6 cập nhật cột Trạng thái. Trước khi nộp, mọi dòng phải là ✅.

---

## 1. Tài liệu phân tích, thiết kế

| STT | Đầu mục               | Vị trí trong repo                                                      | Chủ trì | Trạng thái | Còn thiếu                                                                                                    |
| --: | --------------------- | ---------------------------------------------------------------------- | ------- | :--------: | ------------------------------------------------------------------------------------------------------------ |
|   1 | Product Vision, SRS   | `docs/PRODUCT_VISION.md`, `docs/SRS.md`                                | TV2     |     ✅     | SRS còn ghi 59 API, số đúng là 61 + health (vấn đề số 6 trong `docs/USER_STORIES.md`)                        |
|   2 | Product Backlog       | `docs/PRODUCT_BACKLOG.md`                                              | TV5     |     ✅     |                                                                                                              |
|   3 | Sprint Backlogs       | `docs/sprint-1/SPRINT1_BACKLOG.md`, `docs/sprint-2/SPRINT2_BACKLOG.md` | TV6     |     ✅     | Sprint 1: 15/12 → 20/12, Sprint 2: 21/12 → 25/12/2026, code freeze 24:00 ngày 24/12 (PR #75)                 |
|   4 | User Stories          | `docs/USER_STORIES.md`                                                 | TV6     |     ✅     | Trạng thái v2 (US-46 → 55) đã cập nhật (PR #75)                                                              |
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

| STT | Đầu mục               | Vị trí trong repo                                                                                | Chủ trì   | Trạng thái | Còn thiếu                                                                                                     |
| --: | --------------------- | ------------------------------------------------------------------------------------------------ | --------- | :--------: | ------------------------------------------------------------------------------------------------------------- |
| 8.1 | Test Plan             | `tests/TEST_PLAN.md`                                                                             | TV6       |     ✅     | Bản 1.1, RBAC 62 API khớp code (PR #75)                                                                       |
| 8.2 | Functional Test Case  | `backend/tests/unit/` (55 file), `tests/manual/MANUAL_TEST_CASES.md`                             | TV3 / TV6 |     ✅     | Unit BE 55 file, 320 ca đạt. 133 ca thủ công đã thiết kế (PR #77), chưa chạy                                  |
| 8.3 | UI Test Case          | `frontend/src/__tests__/` (34 file), `tests/manual/MANUAL_TEST_CASES.md`                         | TV4 / TV6 |     ✅     | Vitest 34 file, 289 ca đạt. Ca giao diện thủ công đã thiết kế (PR #77), chưa chạy                             |
| 8.4 | Integration Test      | `backend/tests/integration/` (11 file, 427 ca)                                                   | TV6       |     🔄     | 11 file, 427 ca đạt sau khi sửa lỗi. 6 file Cư dân, Tài chính, Thống kê, v2, RBAC, hiệu năng chờ merge PR #92 |
| 8.5 | Test Scenario (E2E)   | `tests/e2e/`                                                                                     | TV6       |     ✅     | 4 luồng Playwright, 5/5 ca đạt (PR #79). Chưa chạy trên bản deploy                                            |
| 8.6 | Test Data             | `backend/prisma/seed.js`, `frontend/src/mocks/`, `backend/tests/integration/helpers/fixtures.js` | TV6 / TV2 |     ✅     | Test Plan đã sửa đường dẫn fixtures thành `helpers/` (PR #75)                                                 |
| 9.1 | Test Execution Report | `tests/reports/`                                                                                 | TV6       |     ✅     | PR #87. Số liệu cập nhật sau khi sửa lỗi ở PR này                                                             |
| 9.2 | Bug Report            | `tests/reports/`                                                                                 | TV6       |     ✅     | 8 lỗi (#55, #80 → #86) đều đã sửa và đóng issue ngày 24/12/2026                                               |
| 9.3 | Evidence              | `tests/reports/`                                                                                 | TV6       |     ✅     | Log 4 bộ test, 16 ảnh E2E, file xuất, ảnh CI xanh (PR #87)                                                    |
| 9.4 | Regression Checklist  | `tests/reports/`                                                                                 | TV6       |     ⬜     | Chạy sau code freeze (24:00 ngày 24/12/2026)                                                                  |

## 3. Sản phẩm và nghiệm thu

|  STT | Đầu mục                         | Vị trí / bằng chứng                                                 | Chủ trì  | Trạng thái | Còn thiếu                                                                                                               |
| ---: | ------------------------------- | ------------------------------------------------------------------- | -------- | :--------: | ----------------------------------------------------------------------------------------------------------------------- |
| 11.1 | Traceability Matrix             | `tests/TRACEABILITY_MATRIX.md`                                      | TV6      |     🔄     | Đưa lên `main` qua PR này. Cột thủ công còn "Chờ" vì 133 ca chưa chạy                                                   |
| 11.2 | Deployment Guide                | `README.md` (mục triển khai), `docs/diagrams/deployment-diagram.md` | TV1      |     ✅     |                                                                                                                         |
| 11.3 | Source + CI Build               | `.github/workflows/ci.yml`                                          | TV1      |     ✅     | Ảnh CI xanh của lần merge cuối đưa vào Evidence                                                                         |
| 11.4 | Môi trường deploy               | Vercel + Render + Supabase                                          | TV1, TV4 |     ⬜     | README vẫn là `https://<ten-app>.vercel.app`, `https://<ten-api>.onrender.com`. Chưa có link chạy thật                  |
| 11.5 | Database + tài khoản            | `backend/prisma/seed.js`, bảng tài khoản mẫu trong README           | TV2, TV1 |     ⚠️     | Đã có seed và 3 tài khoản mẫu. Cần chạy seed trên Supabase                                                              |
| 11.6 | Link demo live + tài khoản test | README                                                              | TV1, TV4 |     ⬜     | Phụ thuộc 11.4                                                                                                          |
|   12 | Hoàn thành US / PBI             | Sprint Backlog 1, 2                                                 | TV6      |     ✅     | Đủ 55 US cả backend và frontend. 8 lỗi phát hiện đều đã sửa (PR #88 → #91)                                              |
|   13 | Tổng hợp kỹ thuật (sheet Excel) | File Checklist Excel                                                | TV1      |     ⬜     | TV6 cung cấp số liệu test từ Test Execution Report                                                                      |
|   14 | Slide trình bày (15–20 trang)   | `docs/slides/`                                                      | TV4      |     ⚠️     | Slide phần Thu phí của TV4 đã có trên `main` (PR #73). Chưa có bộ slide bảo vệ đầy đủ, chưa chốt người tổng hợp (S2-42) |
|   15 | Video demo (7–10 phút)          | Link video trong README                                             | TV6      |     ⬜     | TV6 viết kịch bản và quay trên bản chạy local                                                                           |

---

## 4. Trạng thái PR kiểm thử

| PR        | Nội dung                                                   | Trạng thái                                              |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------- |
| #74       | Chặn reset nhầm CSDL khi chạy Integration Test             | Đã merge 24/12                                          |
| #75       | Contract v2, Sprint 2 Backlog, Test Plan 1.1, User Stories | Đã merge 24/12                                          |
| #76       | Integration Test Cư dân, Tài chính, Thống kê, v2, RBAC     | Merge nhầm vào nhánh của #75, đưa lên `main` qua PR #92 |
| #77       | 133 test case thủ công                                     | Đã merge 24/12                                          |
| #78       | Traceability Matrix, checklist giao nộp                    | Merge nhầm vào nhánh của #77, đưa lên `main` qua PR này |
| #79       | E2E Playwright 4 luồng                                     | Đã merge 24/12                                          |
| #87       | Test Execution Report, Bug Report, Evidence                | Đã merge 24/12                                          |
| #88 → #91 | TV1 sửa 8 lỗi #55, #80 → #86                               | Đã merge 24/12                                          |
| #92       | Đưa Integration Test của #76 lên `main`                    | Chờ merge                                               |

## 5. Việc cần cả nhóm chốt

1. ~~Ngày Sprint và giờ code freeze~~ Đã chốt: code freeze 24:00 ngày 24/12/2026, nộp sản phẩm 25/12/2026.
2. Link deploy Vercel + Render, seed trên Supabase (nhóm chưa deploy, video quay trên bản local).
3. Người tổng hợp slide bảo vệ (S2-42).
4. ~~Lỗi nào sửa trước code freeze~~ Xong: cả 8 lỗi đã sửa ngày 24/12/2026.
5. Wireframe 14 màn của TV5.
