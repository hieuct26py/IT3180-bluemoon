# Integration Test (Supertest + PostgreSQL)

Integration Test gọi API thật qua Express, đọc ghi PostgreSQL thật và đối chiếu từng phản hồi với `docs/api/openapi.yaml`.

## Chuẩn bị (làm một lần)

1. Tạo CSDL rỗng `bluemoon_test`, ví dụ trong pgAdmin: chuột phải **Databases → Create → Database…**. Guard chỉ cho chạy khi cả `DATABASE_URL` và `DIRECT_URL` cùng trỏ tới đúng CSDL `bluemoon_test` ở `localhost`, nếu không test sẽ dừng trước khi reset.
2. Tạo file `backend/.env.test` (đã có trong `.gitignore`, không commit):

```env
NODE_ENV=test
PORT=4001
FRONTEND_URL=http://localhost:5173
DATABASE_URL="postgresql://postgres:<mật khẩu>@localhost:<cổng>/bluemoon_test?schema=public"
DIRECT_URL="postgresql://postgres:<mật khẩu>@localhost:<cổng>/bluemoon_test?schema=public"
JWT_ACCESS_SECRET="<chuỗi ngẫu nhiên>"
JWT_REFRESH_SECRET="<chuỗi ngẫu nhiên khác>"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"
```

Sinh chuỗi ngẫu nhiên: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## Chạy

```bash
cd backend
npm run test:it                  # toàn bộ
npm run test:it -- users         # một file
```

- `npm test` và `npm run test:unit` không chạy thư mục này. CI chạy Integration Test ở job riêng `backend-integration` với PostgreSQL 15.
- Mỗi lần chạy, `globalSetup` dựng lại schema bằng `prisma migrate reset`. Mỗi file test tự xóa sạch dữ liệu và nạp lại `prisma/seed.js`.
- Các file chạy tuần tự (`--runInBand`) vì dùng chung một CSDL.

## Cấu trúc

| Đường dẫn              | Nội dung                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `setup/loadEnv.js`     | Nạp `.env.test`, chặn chạy nếu `DATABASE_URL` hoặc `DIRECT_URL` không phải `bluemoon_test` ở localhost |
| `setup/setupEnv.js`    | Gọi `loadTestEnv()` trong từng file test                                                               |
| `setup/globalSetup.js` | Dựng lại schema từ migration                                                                           |
| `helpers/db.js`        | `resetDatabase()`: xóa 15 bảng và nạp lại seed                                                         |
| `helpers/fixtures.js`  | Tài khoản seed, mật khẩu seed, tạo tài khoản phụ, đọc Audit Log                                        |
| `helpers/auth.js`      | `bearer(user)` ký token sẵn, `loginAgent()` đăng nhập thật giữ cookie                                  |
| `helpers/contract.js`  | `expectContract(res, method, path)`: kiểm tra mã HTTP và schema theo OpenAPI                           |

## Quy ước

- Tên ca: `IT-<MODULE>-<số>`, khớp với Test Plan và Traceability Matrix.
- Ca phân quyền dùng `bearer(user)` thay vì đăng nhập: `authLimiter` chỉ cho 15 lượt đăng nhập hoặc đổi mật khẩu mỗi file test.
- Mọi phản hồi chính đều qua `expectContract` để phát hiện lệch contract.
- Lỗi backend mới phát hiện được giữ bằng `test.failing` kèm số issue. Khi backend sửa xong, ca đó sẽ báo đỏ: đổi lại thành `test`.

## Các file test

| File                      | Phạm vi                                                                                     | Số ca |
| ------------------------- | ------------------------------------------------------------------------------------------- | ----- |
| `auth.test.js`            | Đăng nhập, refresh, đăng xuất, phiên                                                        | 14    |
| `auth-password.test.js`   | Đổi mật khẩu, thu hồi phiên                                                                 | 7     |
| `auth-rate-limit.test.js` | Giới hạn số lần đăng nhập                                                                   | 3     |
| `users.test.js`           | Tài khoản BQT, hồ sơ cá nhân                                                                | 52    |
| `auditLogs.test.js`       | Nhật ký kiểm toán                                                                           | 12    |
| `rbac.test.js`            | Ma trận phân quyền mọi API nghiệp vụ, sinh từ `x-roles` trong contract                      | 201   |
| `residency.test.js`       | Căn hộ, hộ khẩu, tách hộ, đổi chủ hộ, nhân khẩu, tạm trú/tạm vắng, xuất dữ liệu cư trú      | 41    |
| `finance.test.js`         | Khoản thu, quỹ tự nguyện, kỳ thu, hóa đơn, thu phí chống trùng, hủy phiếu, biên lai         | 40    |
| `statsReports.test.js`    | Dashboard, thống kê theo kỳ, quỹ, công nợ, xuất báo cáo                                     | 11    |
| `v2.test.js`              | Phương tiện, phí gửi xe, nhập bảng kê thu hộ, thứ tự phát hành, thống kê và đối soát v2     | 36    |
| `performance.test.js`     | Thời gian phản hồi theo NFR-06 (API dưới 500ms, xuất báo cáo dưới 3 giây) trên dữ liệu seed | 10    |

## Lỗi đã phát hiện và đã sửa

Các lỗi dưới đây do Integration Test phát hiện, từng được giữ bằng `test.failing`. TV1 sửa trong PR #88 → #91 ngày 24/12/2026, các ca đã đổi lại thành `test` và đều đạt. Hiện không còn ca `test.failing` nào.

| Mã              | Ca                              | Mô tả                                                                                                                                                                                                                                                 | Phụ trách |
| --------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| BUG-IT-01 (#81) | IT-PWD-05                       | JWT `iat` tính theo giây còn `passwordChangedAt` tính theo mili giây, nên đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị trả 401. Nếu chỉ so theo giây thì IT-PWD-04 hỏng. Gợi ý: thêm claim thời điểm cấp theo mili giây hoặc `tokenVersion`. | TV1       |
| BUG-IT-02 (#82) | IT-HH-07                        | Hộ đã `MOVED_OUT` vẫn sửa được (ví dụ đổi mã hộ), contract yêu cầu trả 409.                                                                                                                                                                           | TV2       |
| BUG-IT-03 (#83) | IT-HH-04                        | `GET /households/{id}` trả cả nhân khẩu đã chuyển đi (`isActive = false`), contract chỉ gồm nhân khẩu đang thuộc hộ.                                                                                                                                  | TV2       |
| BUG-IT-04 (#84) | IT-HH-10                        | Cho cả hộ chuyển đi (`status = MOVED_OUT`) nhưng nhân khẩu vẫn `PERMANENT`, `isActive = true` và không có biến động `MOVE_OUT`.                                                                                                                       | TV2       |
| BUG-IT-05 (#85) | IT-HIST-01                      | `GET /households/{id}/payment-history` trả `data = { household, payments }`, contract và màn hình đọc mảng nên tab lịch sử nộp phí trống.                                                                                                             | TV3       |
| BUG-IT-06 (#86) | IT-PAY-02                       | `POST /payments` trả `payment.invoice.paidAmount` là số trước khi cộng khoản vừa thu.                                                                                                                                                                 | TV3       |
| #55             | IT-ORD-01, IT-ORD-02, IT-UTL-13 | Issue của TV4. Nhập bảng kê hoặc tính tiền xe trước khi phát hành thì hóa đơn thiếu phí bắt buộc (phát hành trả 201 nhưng hộ chỉ có dòng thu hộ, hoặc trả 409). Nhập bảng kê với `amount: null` trả 201 và ghi số 0.                                  | TV3       |
