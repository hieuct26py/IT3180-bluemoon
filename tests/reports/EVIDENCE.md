# EVIDENCE — BẰNG CHỨNG KIỂM THỬ BLUEMOON

| Thuộc tính     | Thông tin                                                               |
| -------------- | ----------------------------------------------------------------------- |
| **Người viết** | **TV6** — QA Automation & PM                                            |
| **Ngày thu**   | 24/12/2026                                                              |
| **Đi kèm**     | `tests/reports/TEST_EXECUTION_REPORT.md`, `tests/reports/BUG_REPORT.md` |

Mọi bằng chứng bên dưới lấy từ lần chạy thật ngày 24/12/2026. Ảnh E2E do Playwright chụp tự động ở cuối mỗi bước chính, trên CSDL test với dữ liệu seed (tên cư dân trong ảnh là dữ liệu mẫu, không phải người thật).

---

## 1. Log chạy test

| File                                      | Nội dung                                             | Kết quả         |
| ----------------------------------------- | ---------------------------------------------------- | --------------- |
| `evidence/test-logs/unit-backend.txt`     | 54 file Unit Test Backend, số ca từng file, coverage | 294/294 đạt     |
| `evidence/test-logs/vitest-frontend.txt`  | 34 file Vitest Frontend, số ca từng file, coverage   | 289/289 đạt     |
| `evidence/test-logs/integration-test.txt` | 11 file Integration Test, số ca từng file, coverage  | 427/427 đạt     |
| `evidence/test-logs/e2e-playwright.txt`   | 4 luồng E2E và ca giữ lỗi #80                        | 5/5 như dự kiến |

**Chạy lại để kiểm chứng:**

```bash
cd backend && npm run test:unit -- --coverage      # Unit Test Backend
cd frontend && npm test                             # Vitest Frontend
cd backend && npm run test:it                       # Integration Test, cần backend/.env.test trỏ tới bluemoon_test
cd tests/e2e && npm ci && npm test                  # E2E, xem tests/e2e/README.md
```

---

## 2. CI trên GitHub Actions

Lần chạy cuối trên `main` (commit `43692f3`, sau khi merge PR #73): 3 job đều xanh.

- Lần chạy: https://github.com/hieuct26py/IT3180-bluemoon/actions/runs/51385251099
- Ảnh chụp: `evidence/ci/ci-main.png`: lần chạy #170, 3 job xanh trong 1 phút 3 giây. 3 cảnh báo chỉ là thông báo GitHub sắp ngừng Node.js 20 cho `actions/checkout` và `actions/setup-node`, không ảnh hưởng kết quả test

Lần chạy của các PR kiểm thử: xem bảng mục 6 `TEST_EXECUTION_REPORT.md`.

---

## 3. Ảnh E2E theo bước

### E2E-01 — Cư trú (US-01, 07, 13, 18, 22, 24)

| Bước | Ảnh                                                 | Kiểm tra trong test                                    |
| ---- | --------------------------------------------------- | ------------------------------------------------------ |
| 1    | `evidence/e2e/E2E-01-01-tao-tai-khoan.png`          | ADMIN tạo `staff.e2e`, dòng tài khoản hiện "Hoạt động" |
| 2    | `evidence/e2e/E2E-01-02-tao-ho-khau.png`            | STAFF tạo hộ HK-602 cho căn 602 kèm chủ hộ             |
| 3    | `evidence/e2e/E2E-01-03-them-nhan-khau.png`         | Thêm thành viên vào HK-602                             |
| 4    | `evidence/e2e/E2E-01-04-khai-bao-tam-vang.png`      | Khai báo tạm vắng cho thành viên                       |
| 5    | `evidence/e2e/E2E-01-05-xuat-co-quan-chuc-nang.png` | Xuất Excel cho cơ quan chức năng                       |
| File | `evidence/e2e/E2E-01-du-lieu-cu-tru.xlsx`           | File xuất có HK-602, chủ hộ và thành viên              |

### E2E-02 — Thu phí (US-30, 31, 33, 34, 35, 37, 39, 41, 44)

| Bước | Ảnh                                                | Kiểm tra trong test                                                    |
| ---- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| 1    | `evidence/e2e/E2E-02-01-phat-hanh-hoa-don.png`     | Tạo kỳ thu 11/2026, phát hành hóa đơn                                  |
| 2    | `evidence/e2e/E2E-02-02-bien-lai-thu-mot-phan.png` | Thu 500.000, bấm xác nhận 2 lần liên tiếp vẫn chỉ tạo 1 phiếu (NFR-05) |
| 3    | `evidence/e2e/E2E-02-03-huy-phieu.png`             | Hủy phiếu 500.000, phiếu hiện "Đã hủy", phiếu còn lại "Đã thu"         |
| 4    | `evidence/e2e/E2E-02-04-chot-so.png`               | Còn nợ đúng 500.000 đ. Chốt sổ xong thì nút phát hành biến mất         |
| 5    | `evidence/e2e/E2E-02-05-dashboard.png`             | Dashboard "Tổng đã thu" tăng đúng số tiền thu hợp lệ                   |
| File | `evidence/e2e/E2E-02-bluemoon-2026-11.xlsx`        | Sổ thu kỳ 11/2026 có HK-P3001                                          |

### E2E-03 — Gửi xe (US-46, 48, 49, 53)

| Bước | Ảnh                                           | Kiểm tra trong test                                                     |
| ---- | --------------------------------------------- | ----------------------------------------------------------------------- |
| 1    | `evidence/e2e/E2E-03-01-dang-ky-xe.png`       | Đăng ký xe máy 30E-555.66 cho HK-P3001, trạng thái "Đang gửi"           |
| 2    | `evidence/e2e/E2E-03-02-tinh-phi-gui-xe.png`  | Tính phí gửi xe kỳ 12/2026, tổng hóa đơn tăng đúng bằng các dòng phí xe |
| 3    | `evidence/e2e/E2E-03-03-bien-lai-thu-gop.png` | Thu gộp một lần, hóa đơn chuyển "Đã thu đủ"                             |

### E2E-04 — Thu hộ điện, nước, internet (US-50 → 55)

| Bước | Ảnh / file                                            | Kiểm tra trong test                                                                                 |
| ---- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1    | `evidence/e2e/E2E-04-bluemoon-utility-template.csv`   | File mẫu đúng cột `apartmentCode,utilityType,oldIndex,newIndex,amount`                              |
| 2    | `evidence/e2e/E2E-04-bang-ke-2027-01.csv`             | Bảng kê tải lên: căn 601, điện, nước, internet, tổng 875.000                                        |
| 3    | `evidence/e2e/E2E-04-01-xem-truoc-bang-ke.png`        | Xem trước hiện tổng 875.000 đ                                                                       |
| 4    | `evidence/e2e/E2E-04-02-ket-qua-phat-hanh.png`        | Phát hành, hóa đơn kỳ 01/2027 tăng đúng 875.000                                                     |
| 5    | `evidence/e2e/E2E-04-03-doi-soat.png`                 | Màn đối soát. **Ảnh cũng cho thấy lỗi #80:** cột PAID = 0 đ, 3 dòng vẫn BILLED dù hóa đơn đã thu đủ |
| 6    | `evidence/e2e/E2E-04-bluemoon-utilities-2027-01.xlsx` | Bảng đối soát xuất ra có 3 dòng của căn 601, tổng 875.000                                           |

### E2E-04b — Lỗi đã biết #80

| Ảnh                                    | Nội dung                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `evidence/e2e/E2E-04b-loi-da-biet.png` | Ảnh lúc ca kiểm tra trạng thái bảng kê thất bại như dự kiến (lỗi vẫn còn) |

---

## 4. Test case thủ công

Ảnh và kết quả vòng 1 của 133 ca thủ công được bổ sung vào `evidence/manual/` sau khi chạy xong. Số liệu tổng hợp ở mục 5 `TEST_EXECUTION_REPORT.md`.

---

## 5. Chưa có bằng chứng

| Hạng mục                        | Lý do                                |
| ------------------------------- | ------------------------------------ |
| E2E, NFR-06, NFR-10 trên deploy | Nhóm chưa có môi trường deploy       |
| Kiểm thử trên Firefox, Safari   | Ngoài phạm vi, E2E chỉ chạy Chromium |
