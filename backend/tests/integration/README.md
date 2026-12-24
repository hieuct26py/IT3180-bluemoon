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
- Lỗi backend đã biết được giữ bằng `test.failing` kèm mã bug. Khi backend sửa xong, ca đó sẽ báo đỏ: đổi lại thành `test`.

## Lỗi đã biết

| Mã        | Ca        | Mô tả                                                                                                                                                                                                                                                                                                                                              | Phụ trách |
| --------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| BUG-IT-01 | IT-PWD-05 | JWT `iat` tính theo giây còn `passwordChangedAt` tính theo mili giây, nên đăng nhập lại trong cùng giây với lúc đổi mật khẩu bị trả 401. Nếu chỉ sửa bằng cách so theo giây thì IT-PWD-04 hỏng, vì token cũ cấp trong cùng giây sẽ còn dùng được. Hướng sửa gợi ý: thêm claim thời điểm cấp tính theo mili giây hoặc thêm `tokenVersion` cho user. | TV1       |
