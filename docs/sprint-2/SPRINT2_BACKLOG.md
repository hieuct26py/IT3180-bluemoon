# SPRINT 2 BACKLOG — BLUEMOON v2.0

| Thuộc tính | Thông tin |
|---|---|
| **Người chủ trì** | **TV6** — QA Automation & PM |
| **Người review** | **TV1** (BE Lead), **TV4** (FE Lead) |
| **Thời gian** | Tuần 5 → Tuần 7 (bắt đầu: 21/12/2026, code freeze: 24:00 ngày 24/12/2026, Sprint Review và nộp sản phẩm: 25/12/2026) |
| **Phạm vi** | 8 PBI (PBI-17 → PBI-24), 10 User Stories (US-46 → US-55), **51 điểm** |
| **Tài liệu gốc** | `docs/PRODUCT_BACKLOG.md`, `docs/USER_STORIES.md`, `docs/api/openapi.yaml` (bản 2.0.0) |
| **Cập nhật trạng thái** | 24/12/2026, theo PR đã merge và issue trên GitHub |

---

## 1. Mục tiêu Sprint

1. Phát hành v2.0: quản lý phương tiện, tính phí gửi xe vào kỳ thu, nhập bảng kê điện, nước, internet và thống kê thu hộ tách khỏi doanh thu BQT.
2. Rà soát bảo mật, Responsive toàn ứng dụng, CI chạy cả Unit Test và Integration Test trên PostgreSQL.
3. Hoàn thiện tài liệu: UML, kiến trúc, contract v2, kiểm thử thủ công, 4 báo cáo kiểm thử và ma trận truy vết.
4. Triển khai bản chạy thật (Vercel, Render, Supabase), slide và video demo.

**Định nghĩa hoàn thành (DoD):** như Sprint 1, thêm hai điều kiện:
- API v2 có trong `openapi.yaml` và được Integration Test đối chiếu schema.
- Chạy lại toàn bộ kiểm thử v1 (hồi quy) không có ca nào hỏng.

---

## 2. Phạm vi Sprint

| PBI | Tên | Điểm | User Story | Ưu tiên | BE | FE |
|---|---|---|---|---|---|---|
| PBI-17 | Phương tiện gửi xe | 5 | US-46, US-47 | Must Have | TV2 | TV5 |
| PBI-18 | Phí gửi xe gộp kỳ thu | 5 | US-48, US-49 | Must Have | TV3 | TV5 |
| PBI-19 | Nhập bảng kê Điện–Nước–Internet | 13 | US-50, US-51, US-52 | Must Have | TV3 | TV5 |
| PBI-20 | Thu phí tổng hợp v2.0 | 5 | US-53 | Must Have | TV3 | TV4 |
| PBI-21 | Thống kê và đối soát thu hộ | 5 | US-54, US-55 | Should Have | TV2 | TV5 |
| PBI-22 | Bảo mật, Responsive, kiểm thử hồi quy | 8 | — | Must Have | TV1, TV2 | TV4, TV5 |
| PBI-23 | Tài liệu thiết kế, UML, báo cáo kiểm thử | 5 | — | Must Have | Cả nhóm | Cả nhóm |
| PBI-24 | Triển khai, slide, video demo | 5 | — | Must Have | TV1, TV2 | TV4, TV5, TV6 |
| **Tổng** | | **51** | **10 US** | | | |

PBI-22, PBI-23, PBI-24 là hạng mục kỹ thuật và tài liệu nên không tách User Story. Tiêu chí chấp nhận lấy theo `PRODUCT_BACKLOG.md`.

---

## 3. Công việc chi tiết

**Ký hiệu trạng thái:** ✅ đã merge vào `main`, ⏳ đang có PR hoặc đang làm, ⬜ chưa làm.

### 3.1. PBI-17 — Phương tiện gửi xe (5 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-01 | API `GET`, `POST`, `PATCH`, `DELETE /vehicles`, xóa mềm, chống trùng biển số | TV2 | ✅ PR #52 |
| S2-02 | `VehicleManagementPage`: lọc, đăng ký, sửa, ngừng gửi | TV5 | ✅ PR #58 |
| S2-03 | Contract 4 API phương tiện | TV6 | ⏳ PR contract v2 |
| S2-04 | Integration Test phương tiện (phân quyền, trùng biển số, ngày ngừng gửi) | TV6 | ⬜ |

### 3.2. PBI-18 — Phí gửi xe gộp kỳ thu (5 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-05 | `ParkingFeeStrategy` và `POST /billing-periods/{id}/calculate-parking` | TV3 | ✅ PR #51 |
| S2-06 | `ParkingFeeSummaryPage`: số xe và tiền gửi xe theo hộ | TV5 | ✅ PR #58 |
| S2-07 | Contract API tính phí gửi xe | TV6 | ⏳ PR contract v2 |
| S2-08 | Integration Test tính phí gửi xe (tròn tháng, theo ngày, chạy lại, kỳ đã chốt) | TV6 | ⬜ |

### 3.3. PBI-19 — Nhập bảng kê Điện–Nước–Internet (13 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-09 | File mẫu, xem trước (Excel, CSV, multipart), xác nhận nhập trong transaction | TV3 | ✅ PR #51 |
| S2-10 | `UtilityImportPage`: tải mẫu, tải file, bảng lỗi từng dòng, xác nhận nhập | TV5 | ✅ PR #60 |
| S2-11 | Contract 3 API thu hộ | TV6 | ⏳ PR contract v2 |
| S2-12 | Integration Test nhập bảng kê (dòng lỗi, dòng trùng, bỏ qua trùng, file lớn) | TV6 | ⬜ |

### 3.4. PBI-20 — Thu phí tổng hợp v2.0 (5 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-13 | Dòng phí `PARKING`, `UTILITY` vào chung hóa đơn, tính lại tổng tiền | TV3 | ✅ PR #51 |
| S2-14 | Màn thu tiền, biên lai, lịch sử thu nhóm dòng phí theo loại | TV4 | ⏳ PR #70, #71, #72 |
| S2-15 | E2E luồng thu phí tổng hợp | TV6 | ⬜ chờ S2-14 |

### 3.5. PBI-21 — Thống kê và đối soát thu hộ (5 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-16 | `GET /stats/v2-summary` và `GET /reports/export/utilities` | TV2 | ✅ PR #62 |
| S2-17 | `UtilityReconciliationPage` và khối thống kê v2 trên Dashboard | TV5 | ✅ PR #60 |
| S2-18 | Contract 2 API thống kê và xuất đối soát | TV6 | ⏳ PR contract v2 |
| S2-19 | Integration Test thống kê v2 và file xuất | TV6 | ⬜ |

### 3.6. PBI-22 — Bảo mật, Responsive, kiểm thử hồi quy (8 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-20 | Rà soát phân quyền và khóa tài khoản trên toàn bộ API, kiểm tra 15 bảng | TV1 | ✅ PR #68 |
| S2-21 | Giới hạn tần suất toàn cục, Audit Log cho sự kiện v2, header bảo mật | TV1 | ✅ PR #66 |
| S2-22 | Job CI `backend-integration` với PostgreSQL 15 | TV2 | ✅ PR #46 |
| S2-23 | Guard Integration Test kiểm tra cả `DATABASE_URL` và `DIRECT_URL` | TV6 | ⏳ PR `test/it-env-guard` |
| S2-24 | Responsive các trang Cư dân, Thống kê, v2 | TV5 | ✅ PR #60 |
| S2-25 | Hoàn thiện phiên đăng nhập, điều hướng | TV4 | ✅ PR #67 |
| S2-26 | Integration Test các phân hệ v1 còn lại (Cư dân, Tài chính, Thống kê, Xuất báo cáo) | TV6 | ⬜ |
| S2-27 | E2E 4 luồng chính trên bản chạy thật | TV6 | ⬜ |
| S2-28 | Chạy hồi quy toàn bộ v1 + v2, ghi Regression Checklist | TV6 | ⬜ |

### 3.7. PBI-23 — Tài liệu thiết kế, UML, báo cáo kiểm thử (5 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-29 | `DESIGN_PATTERNS.md`, Class Diagram, 6 Sequence Diagram | TV3 | ✅ PR #61 |
| S2-30 | `ARCHITECTURE.md`, Component Diagram, ERD theo schema v1 + v2 | TV1 | ✅ PR #69 |
| S2-31 | Deployment Diagram và hướng dẫn triển khai | TV2 | ✅ PR #64 |
| S2-32 | Đồng bộ Product Vision và SRS với bản v2.0 | TV2 | ✅ PR #65 |
| S2-33 | Use Case, Activity Diagram | TV4, TV5 | ✅ PR #45, #60 |
| S2-34 | Sprint 2 Backlog, cập nhật User Stories v2 | TV6 | ⏳ PR contract v2 |
| S2-35 | Test case thủ công v1 + v2 (tối thiểu 80 ca) | TV6 | ⬜ |
| S2-36 | 4 báo cáo kiểm thử: Test Execution, Bug, Evidence, Regression | TV6 | ⬜ |
| S2-37 | Ma trận truy vết User Story → API → Test → Bug | TV6 | ⬜ |

### 3.8. PBI-24 — Triển khai, slide, video demo (5 điểm)

| ID | Công việc | Người làm | Trạng thái |
|---|---|---|---|
| S2-38 | Cấu hình Render, Supabase, trust proxy, CORS nhiều origin | TV2 | ✅ PR #63 |
| S2-39 | Cấu hình Vercel cho Frontend | TV4 | ✅ PR #67 |
| S2-40 | Công bố link chạy thật, `GET /api/health` trả 200 | TV1, TV2 | ⏳ README còn để link mẫu |
| S2-41 | Bộ giao diện và slide demo thu phí | TV4 | ⏳ PR #73 |
| S2-42 | Slide bảo vệ (15–20 trang) | Cả nhóm | ⬜ |
| S2-43 | Video demo 7–10 phút cho v1.0 và v2.0 | TV6 | ⬜ chờ S2-40 |

---

## 4. Kế hoạch theo tuần

| Tuần | Mục tiêu | Công việc |
|---|---|---|
| **5** | Backend v2 và màn v2 xong | S2-01, S2-02, S2-05, S2-06, S2-09, S2-10, S2-13 |
| **6** | Thống kê v2, bảo mật, tài liệu thiết kế, contract v2 | S2-03, S2-07, S2-11, S2-14, S2-16 → S2-25, S2-29 → S2-34 |
| **7** | Integration Test, E2E, báo cáo, triển khai, video | S2-04, S2-08, S2-12, S2-15, S2-19, S2-26 → S2-28, S2-35 → S2-43 |

---

## 5. Tiến độ ngày 23/12/2026

| Nhóm việc | Xong | Đang làm | Chưa làm |
|---|---|---|---|
| Backend v2 (S2-01, 05, 09, 13, 16) | 5 | 0 | 0 |
| Frontend v2 (S2-02, 06, 10, 14, 17) | 4 | 1 | 0 |
| Bảo mật, CI, Responsive (S2-20 → S2-25) | 5 | 1 | 0 |
| Tài liệu thiết kế (S2-29 → S2-34) | 5 | 1 | 0 |
| Contract v2 (S2-03, 07, 11, 18) | 0 | 4 | 0 |
| Kiểm thử (S2-04, 08, 12, 15, 19, 26 → 28, 35 → 37) | 0 | 0 | 11 |
| Triển khai, slide, video (S2-38 → S2-43) | 2 | 2 | 2 |
| **Tổng 43 công việc** | **21** | **9** | **13** |

Phần code v2 đã xong gần hết. Phần còn lại chủ yếu là kiểm thử, báo cáo và video, đều do TV6 làm sau khi có contract v2 và link chạy thật.

---

## 6. Rủi ro và vấn đề cần xử lý

| # | Vấn đề | Ảnh hưởng | Phụ trách | Hướng xử lý |
|---|---|---|---|---|
| 1 | Contract v2 viết sau khi code đã merge | Dễ lệch giữa code, contract và màn hình | TV6 | Contract v2 viết theo code và đã chạy thử 21 ca với Backend thật: phân quyền, mã lỗi và dữ liệu trả về đều khớp |
| 2 | Trường ngày trả hai dạng: `YYYY-MM-DD` (Tạm trú) và `YYYY-MM-DDT00:00:00.000Z` (các phần còn lại) | Hiển thị lệch ngày nếu client đổi múi giờ | TV4, TV5 | Contract chấp nhận cả hai dạng. Client chỉ lấy 10 ký tự đầu, không dùng `new Date()` để đổi múi giờ |
| 3 | `GET /households/{id}/payment-history` trả object `{ household, payments }`, contract là mảng | Tab lịch sử nộp phí trống | TV3 | Issue #85, ca IT-HIST-01 giữ `test.failing` |
| 4 | `POST /payments` trả `invoice.paidAmount` trước khi cộng khoản vừa thu | Màn thu tiền hiện sai số đã thu | TV3 | Issue #86, ca IT-PAY-02 giữ `test.failing` |
| 5 | BUG-IT-01: đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị `401` | Hiếm gặp, chỉ khi thao tác rất nhanh | TV1 | Issue #81, ca IT-PWD-05 giữ `test.failing` |
| 6 | Màn thu phí (#70, #71, #72) merge muộn | E2E luồng thu phí phải chờ | TV4 | Đã merge 23/12. E2E 4 luồng đạt ngày 24/12 (PR #79) |
| 7 | Chưa có link chạy thật | Chưa quay được video, chưa chạy E2E trên bản deploy | TV1, TV2 | Công bố link Vercel và Render trong README |
| 8 | Nhập bảng kê cho căn hộ trống vẫn lưu bảng kê nhưng không vào hóa đơn nào | Tiền thu hộ không có người nộp | TV3 | Cần chốt: chặn ở bước xem trước, hay giữ để đối soát với nhà cung cấp |
| 9 | Bảng kê thu hộ không chuyển `PAID` khi hóa đơn thu đủ | Đối soát luôn báo "Đã thu hộ xong" bằng 0 | TV3 | Issue #80, ca E2E-04b giữ `test.fail()` |

---

## 7. Họp Sprint

| Buổi | Thời gian | Nội dung |
|---|---|---|
| Sprint Planning | Đầu Tuần 5 (21/12/2026) | Chốt 8 PBI, chia việc BE, FE, QA |
| Daily | Mỗi ngày trên nhóm chat | Hôm qua làm gì, hôm nay làm gì, đang vướng gì |
| Code freeze | 24:00 ngày 24/12/2026 | Không merge thêm tính năng. Chỉ merge PR sửa lỗi có issue khi TV1 và TV6 đồng ý. TV6 chạy lại toàn bộ test trên `main` (Regression) |
| Sprint Review | Cuối Tuần 7, ngày 25/12/2026 | Demo v2.0 trên bản chạy thật, đối chiếu tiêu chí chấp nhận của 10 US |
| Retrospective | Sau Sprint Review | Rút kinh nghiệm: contract đi sau code, gộp PR muộn |
