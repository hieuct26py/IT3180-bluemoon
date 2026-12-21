# Các trường hợp sử dụng của BlueMoon

Bốn sơ đồ mô tả ai có thể thực hiện từng nghiệp vụ. Đường liền nối tác nhân với chức năng tương ứng. Các mã dưới tác nhân cho biết vai trò nào có quyền thực hiện chức năng đó. Một tài khoản có thể đảm nhiệm nhiều việc, chẳng hạn `ADMIN` vừa quản lý tài khoản vừa được thu tiền.

Phạm vi dựa trên [đặc tả yêu cầu](../SRS.md), [Product Backlog](../PRODUCT_BACKLOG.md) và [OpenAPI](../api/openapi.yaml). Các sơ đồ mô tả yêu cầu, kể cả phần đang chờ triển khai.

| Sơ đồ | Yêu cầu | Phiên bản |
|---|---|---|
| [Tổng quan](./01-overview.svg) | FR-01 đến FR-24 | 1 và 2 |
| [Tài khoản và cư dân](./02-auth-residents.svg) | FR-01 đến FR-11 | 1 |
| [Thu phí và quỹ tự nguyện](./03-finance.svg) | FR-12 đến FR-20 | 1 |
| [Gửi xe và thu hộ](./04-extensions.svg) | FR-21 đến FR-24 | 2 |

Mỗi sơ đồ có bản SVG để xem trên GitHub và mã PlantUML để chỉnh sửa. Khi thay đổi quyền hoặc tên nghiệp vụ, cập nhật cả hai bản và đối chiếu lại với yêu cầu tương ứng.

## 1. Tổng quan hệ thống BlueMoon

Các nghiệp vụ gửi xe và thu hộ thuộc phiên bản 2. Các chức năng còn lại thuộc phiên bản 1. Người nộp tiền là đối tượng được ghi nhận trên phiếu, thành viên ban quản trị trực tiếp thao tác với phần mềm.

![Tổng quan hệ thống BlueMoon](./01-overview.svg)

[Mã PlantUML](./01-overview.puml)

## 2. Tài khoản và cư dân

Kế toán được xem dữ liệu cư dân để đối chiếu hóa đơn. Chỉ ADMIN và STAFF thay đổi thông tin cư trú. Đăng nhập thành công là điều kiện trước khi thực hiện các nghiệp vụ được bảo vệ.

![Tài khoản và cư dân](./02-auth-residents.svg)

[Mã PlantUML](./02-auth-residents.puml)

## 3. Thu phí và quỹ tự nguyện

Mỗi phiếu thu gắn với đúng một hóa đơn hoặc một quỹ. Nếu mất phản hồi, gửi lại cùng khóa và giữ nguyên nội dung. Khi hủy phiếu, người thu phải ghi lý do. Hệ thống chỉ trừ số tiền của phiếu đó khỏi tổng đã nộp. Chỉ `ADMIN` được tra cứu lịch sử đơn giá qua nhật ký kiểm toán.

**Quyền in lại biên lai.** Bảng quyền trong SRS gộp thu tiền, xuất biên lai và hủy phiếu thành một dòng. Sơ đồ này tách quyền đọc theo [US-37 và US-38](../USER_STORIES.md), [OpenAPI](../api/openapi.yaml) và [các tuyến xử lý phiếu thu](../../backend/src/routes/payment.routes.js). `STAFF` được xem lịch sử và in lại biên lai có sẵn. Chỉ `ADMIN` và `ACCOUNTANT` được lập hoặc hủy phiếu.

![Thu phí và quỹ tự nguyện](./03-finance.svg)

[Mã PlantUML](./03-finance.puml)

## 4. Gửi xe và thu hộ

Đây là thiết kế Sprint 2. Bảng kê điện, nước và Internet được kiểm tra trước khi xác nhận. Báo cáo cần tách khoản thu hộ khỏi doanh thu của ban quản trị.

![Gửi xe và thu hộ](./04-extensions.svg)

[Mã PlantUML](./04-extensions.puml)
