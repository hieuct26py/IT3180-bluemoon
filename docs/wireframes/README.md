# BlueMoon · Wireframe và bản xem giao diện (28 màn hình)

Thư mục này tập hợp đủ 28 màn hình SVG của hệ thống BlueMoon: 14 màn hình quản trị và thu phí do Đinh Thành Đạt (TV4) phụ trách và 14 màn hình cư dân, thống kê và dịch vụ v2.0 do TV5 phụ trách. Chọn tên màn hình để xem bản SVG. Để chỉnh sửa trong Figma, tải tệp SVG rồi kéo vào khung thiết kế. Các ảnh dùng dữ liệu mẫu và không chứa tương tác.

> **Ghi chú:** 14 bản SVG của TV5 được xuất vector từ giao diện web đã hoàn thiện (chạy local với dữ liệu mẫu, cùng định dạng SVG với 14 màn của TV4). Khi nhóm chốt tệp Figma gốc, bổ sung đường dẫn tại đây.

## Phần 1 · Quản trị và thu phí (TV4 — 14 màn hình)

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

## Phần 2 · Cư dân, thống kê và v2.0 (TV5 — 14 màn hình)

*Ảnh giao diện đã hoàn thiện, xuất SVG dùng thay wireframe.*

### Cư dân (7 màn hình)

| Màn hình | Thao tác chính |
| --- | --- |
| [15 · Căn hộ](apartments.svg) | Tra cứu danh mục căn hộ theo tầng, loại căn và trạng thái sử dụng; thêm căn hộ mới. |
| [16 · Hộ khẩu](households.svg) | Lọc hộ khẩu theo tầng/trạng thái, thêm hộ mới và mở chi tiết hộ. |
| [17 · Chi tiết hộ khẩu](household-detail.svg) | Xem thành viên, lịch sử nộp phí, đổi chủ hộ và tách hộ. |
| [18 · Nhân khẩu](residents.svg) | Tìm kiếm, thêm/sửa nhân khẩu và ghi nhận chuyển đi. |
| [19 · Biến động nhân khẩu](residents-history.svg) | Lọc lịch sử chuyển đến, mới sinh, chuyển đi, tách hộ và đổi chủ hộ. |
| [20 · Tạm trú / Tạm vắng](temporary-residences.svg) | Đăng ký, gia hạn và kết thúc khai báo tạm trú, tạm vắng. |
| [21 · Xuất dữ liệu cơ quan chức năng](authority-export.svg) | Xem trước bảng/JSON và xuất hồ sơ cư trú ra Excel/CSV. |

### Thống kê (3 màn hình)

| Màn hình | Thao tác chính |
| --- | --- |
| [22 · Dashboard KPI](dashboard.svg) | Theo dõi quy mô căn hộ/cư dân/xe, công nợ, biểu đồ doanh thu kỳ thu và quỹ tự nguyện. |
| [23 · Tra cứu công nợ](debt-lookup.svg) | Lọc các hóa đơn chưa thu hoặc thu một phần theo kỳ thu, tầng và trạng thái. |
| [24 · Xuất báo cáo](report-export.svg) | Xuất báo cáo thu phí hàng tháng và sổ góp quỹ tự nguyện (Excel/CSV). |

### Dịch vụ mở rộng v2.0 (4 màn hình)

| Màn hình | Thao tác chính |
| --- | --- |
| [25 · Phương tiện gửi xe](vehicles.svg) | Quản lý xe máy, ô tô đang gửi theo hộ; đăng ký, chỉnh sửa và ngừng gửi. |
| [26 · Tổng hợp phí gửi xe](parking-fees.svg) | Dự toán phí gửi xe theo loại phương tiện/hộ khẩu và gộp vào kỳ thu. |
| [27 · Import thu hộ dịch vụ](utility-import.svg) | Tải mẫu, tải file bảng kê Điện–Nước–Internet, xem trước lỗi từng dòng và xác nhận phát hành. |
| [28 · Đối soát thu hộ](utility-reconciliation.svg) | Tách bạch doanh thu gửi xe của BQT và tiền thu hộ nhà cung cấp; xuất bảng đối soát. |

## Kịch bản đối chiếu công nợ

Mở [slide demo thu phí](../slides/BlueMoon-Thu-phi-TV4.pptx) và [sơ đồ nghiệp vụ](../diagrams/03-finance.svg). Phần trình bày có 7 trang, dùng hai bộ dữ liệu riêng.

1. Với hộ HK-1002, kiểm tra hóa đơn tháng 11/2026 có số dư ban đầu 990.000 đ.
2. Lập phiếu A trị giá 30.000 đ rồi lập phiếu B trị giá 20.000 đ. Sau hai lần thu, hộ còn nợ 940.000 đ.
3. Hủy phiếu A và ghi lý do. Kiểm tra phiếu B vẫn có hiệu lực, hóa đơn còn nợ 970.000 đ và biên lai A hiển thị trạng thái đã hủy.
4. Ở trang cuối, dùng tình huống riêng của hộ HK-P3001 để giải thích vì sao gửi lại cùng yêu cầu sau khi mất phản hồi chỉ tạo một phiếu.

Các đường dẫn máy cục bộ trong ghi chú của slide thuộc bộ demo ngoại tuyến. Có thể xem trực tiếp các màn hình minh họa qua bảng trên.
