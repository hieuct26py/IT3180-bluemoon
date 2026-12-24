# E2E Test — BlueMoon (Playwright)

4 luồng liên phân hệ theo mục 3.4 `tests/TEST_PLAN.md`, chạy trên trình duyệt Chromium qua giao diện thật.

| File                             | Mã      | Luồng                                                                                                                      | US                                    |
| -------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `specs/flow1-residency.spec.cjs` | E2E-01  | ADMIN cấp tài khoản STAFF → STAFF tạo hộ khẩu, thêm nhân khẩu → khai báo tạm vắng → xuất dữ liệu cơ quan chức năng         | US-01, 07, 13, 18, 22, 24             |
| `specs/flow2-billing.spec.cjs`   | E2E-02  | ACCOUNTANT tạo kỳ thu → phát hành → thu một phần, bấm xác nhận 2 lần → thu nốt → hủy phiếu → chốt sổ → xuất sổ → Dashboard | US-30, 31, 33, 34, 35, 37, 39, 41, 44 |
| `specs/flow3-parking.spec.cjs`   | E2E-03  | STAFF đăng ký xe → ACCOUNTANT phát hành kỳ, tính phí gửi xe → thu gộp một lần                                              | US-46, 48, 49, 53                     |
| `specs/flow4-utilities.spec.cjs` | E2E-04  | Tải mẫu → tải lên bảng kê → xem trước → xác nhận phát hành → thu hộ → đối soát, xuất bảng đối soát                         | US-50, 51, 52, 53, 54, 55             |
| `specs/flow4-utilities.spec.cjs` | E2E-04b | Bảng kê chuyển "đã thu hộ" (`PAID`) sau khi hóa đơn thu đủ (đã sửa #80 qua PR #89, Pass bình thường)                      | US-54                                 |

Mỗi bước chính có kiểm tra dữ liệu (số tiền hóa đơn, số phiếu, nội dung file Excel, số trên Dashboard) và chụp ảnh làm bằng chứng.

## Chạy trên máy

Yêu cầu: PostgreSQL có CSDL `bluemoon_test` và `backend/.env.test` như phần Integration Test (`backend/tests/integration/README.md`), đã `npm ci` ở `backend/` và `frontend/`.

```bash
cd tests/e2e
npm ci
npm run install:browser   # tải Chromium lần đầu
npm test                  # tự chạy backend :4000 (CSDL bluemoon_test) và frontend :5173
npm run report            # mở báo cáo HTML kèm ảnh từng bước
```

- Mỗi luồng tự xóa và nạp lại seed trên `bluemoon_test` trước khi chạy. `support/env.cjs` dừng ngay nếu `DATABASE_URL` hoặc `DIRECT_URL` không phải `bluemoon_test` trên máy cục bộ.
- `E2E_KEEP_DATA=1 npm test`: chạy cả 4 luồng trên một lần seed (cần chạy `node support/resetDatabase.cjs` trước), giống điều kiện trên bản deploy.
- Cổng 4000 và 5173 phải trống.

## Chạy trên bản deploy

1. Nạp lại seed trên CSDL của bản deploy (một lần, trước khi chạy).
2. Chạy:

```bash
E2E_BASE_URL=https://<ten-app>.vercel.app npm test
```

Khi có `E2E_BASE_URL`, test không khởi động server cục bộ và không chạm CSDL. Mỗi luồng dùng một kỳ thu riêng (11/2026, 12/2026, 01/2027) nên chạy nối tiếp trên một lần seed được. Không chạy lại lần 2 khi chưa nạp lại seed, vì tài khoản `staff.e2e` và hộ `HK-602` đã tồn tại. Nếu chạy `E2E_BASE_URL` vào server dev/deploy đang bật sẵn, hãy đặt `RATE_LIMIT_MAX=5000` trong `backend/.env` (hoặc biến môi trường Render) để tránh chạm giới hạn mặc định `300` request / 15 phút.

## Kết quả

- `playwright-report/`: báo cáo HTML và `results.json` (đưa vào Test Execution Report, Evidence).
- `test-results/`: ảnh, file tải về, trace khi lỗi. Hai thư mục này không commit.

## Lỗi đã biết (Đã xử lý)

| Mã               | Ca      | Mô tả                                                                                                                                                                     | Trạng thái                   |
| ---------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| BUG-E2E-01 (#80) | E2E-04b | Hóa đơn đã thu đủ nhưng bảng kê thu hộ vẫn `BILLED`. Đã sửa tại `InvoiceStatusObserver` & `PrismaUtilityBillRepository` (PR #89), `E2E-04b` đạt **5/5** trên toàn bộ suite. | Đã sửa & đóng (PR #89)       |
