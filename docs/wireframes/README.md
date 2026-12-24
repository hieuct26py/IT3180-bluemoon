# BlueMoon · Giao diện quản trị và thu phí

Đây là 14 màn hình do Đinh Thành Đạt (TV4) phụ trách. Chọn tên màn hình để xem bản SVG. Để chỉnh sửa trong Figma, tải tệp gốc rồi kéo vào khung thiết kế. Các ảnh dùng dữ liệu mẫu và không chứa tương tác.

## Bản phác thảo giao diện

| Màn hình | Thao tác chính |
| --- | --- |
| [01 · Đăng nhập](login.svg) | Nhập tài khoản và mật khẩu. |
| [02 · Hồ sơ cá nhân](profile.svg) | Cập nhật thông tin liên hệ hoặc đổi mật khẩu. |
| [03 · Tài khoản](users.svg) | Kiểm tra vai trò và trạng thái hoạt động của thành viên. |
| [04 · Nhật ký kiểm toán](audit-logs.svg) | Tìm thao tác và xem chi tiết bản ghi. |
| [05 · Khoản thu](fees.svg) | Tra cứu khoản thu và đơn giá đang áp dụng. |
| [06 · Lịch sử đơn giá](fee-types-history.svg) | Đối chiếu giá trước và sau mỗi lần chỉnh sửa. |
| [07 · Kỳ thu](periods.svg) | Chọn tháng và kiểm tra trạng thái kỳ. |
| [08 · Chi tiết kỳ thu](ledger.svg) | Xem danh sách hóa đơn của từng hộ. |
| [09 · Quỹ tự nguyện](campaigns.svg) | Theo dõi các đợt đóng góp và trạng thái nhận tiền. |
| [10 · Hóa đơn](invoice.svg) | Kiểm tra từng khoản và số tiền còn nợ. |
| [11 · Thu phí](collect.svg) | Chọn hộ, khoản thu và số tiền thực nhận. |
| [12 · Biên lai](receipt.svg) | Đối chiếu mã phiếu và in biên lai. |
| [13 · Lịch sử thu](history.svg) | Tìm giao dịch, in lại phiếu và mở thao tác hủy nếu có quyền. |
| [14 · Hủy phiếu](void.svg) | Xác minh số dư sau khi hủy và xem biên lai đã hủy. |

## Kịch bản đối chiếu công nợ

Mở [slide demo thu phí](../slides/BlueMoon-Thu-phi-TV4.pptx) và [sơ đồ nghiệp vụ](../diagrams/03-finance.svg). Phần trình bày có 7 trang, dùng hai bộ dữ liệu riêng.

1. Với hộ HK-1002, kiểm tra hóa đơn tháng 11/2026 có số dư ban đầu 990.000 đ.
2. Lập phiếu A trị giá 30.000 đ rồi lập phiếu B trị giá 20.000 đ. Sau hai lần thu, hộ còn nợ 940.000 đ.
3. Hủy phiếu A và ghi lý do. Kiểm tra phiếu B vẫn có hiệu lực, hóa đơn còn nợ 970.000 đ và biên lai A hiển thị trạng thái đã hủy.
4. Ở trang cuối, dùng tình huống riêng của hộ HK-P3001 để giải thích vì sao gửi lại cùng yêu cầu sau khi mất phản hồi chỉ tạo một phiếu.

Các đường dẫn máy cục bộ trong ghi chú của slide thuộc bộ demo ngoại tuyến. Có thể xem trực tiếp các màn hình minh họa qua bảng trên.
