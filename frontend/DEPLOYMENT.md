# Triển khai giao diện BlueMoon

Chọn thư mục gốc `frontend` trong dự án Vercel của nhóm và dùng Vite. Cài gói bằng `npm ci`, lấy kết quả trong `dist`. Giữ lệnh build trong [vercel.json](vercel.json) để kiểm tra cấu hình trước khi biên dịch. Quy tắc [điều hướng SPA của Vercel](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas) cho phép mở lại các đường dẫn con khi tải lại trang.

1. Đặt `VITE_API_BASE_URL` thành địa chỉ HTTPS thật của Express trên Render, kết thúc bằng `/api`. Đặt `VITE_USE_MOCK=false`. Chỉ dùng dữ liệu công khai trong biến `VITE_*` vì trình duyệt đọc được giá trị của chúng.
2. Nhờ người phụ trách máy chủ khai báo chính xác origin giao diện trong `FRONTEND_URL` hoặc danh sách `CORS_ORIGINS`. Mỗi địa chỉ xem trước cần được cho phép riêng để dùng cookie. Không dùng ký tự đại diện.
3. Chọn bản đã được nhóm duyệt. Chạy `npm run test:deployment`, `node scripts/check-vercel.mjs` với biến môi trường của bản xem trước rồi `npm run build`. Nếu đổi biến trên Vercel, tạo lại bản xem trước.
4. Kiểm tra đăng nhập, tải lại trang hồ sơ, quyền ADMIN khi mở `/fee-types/history` và đăng xuất trên trình duyệt. Nếu có màn thu phí trên nhánh đang thử, đối chiếu số phiếu và công nợ bằng dữ liệu thử riêng.

## Kiểm tra nhanh bản xem trước

Trong thư mục `frontend`, dùng Node.js 20 trở lên và đặt cùng giá trị `VITE_API_BASE_URL` như khi build. Thay địa chỉ ví dụ bằng địa chỉ gốc của bản xem trước mà nhóm đã cho phép truy cập.

```sh
npm run check:preview -- https://web.example.org
```

Lệnh chỉ đọc `/fee-types/history` và `/api/health`. Lệnh trả mã lỗi nếu nhận sai trang, API hoặc cơ sở dữ liệu chưa sẵn sàng, hoặc thiếu quyền CORS cho cookie. Nếu Vercel đang yêu cầu đăng nhập để xem bản thử, dùng trình duyệt đã được cấp quyền. Không cần tắt bảo vệ. Phép thử không xác minh phiên đăng nhập, quyền người dùng hay dữ liệu thanh toán.

Trên máy cá nhân vẫn dùng `npm run dev` với proxy của Vite. Tệp `.env.example` dành cho môi trường cục bộ. Bản mẫu MSW chỉ dùng trong chế độ phát triển.
