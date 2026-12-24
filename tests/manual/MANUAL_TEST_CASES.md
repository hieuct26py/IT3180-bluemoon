# MANUAL TEST CASE — BLUEMOON v1.0 + v2.0

| Thuộc tính       | Thông tin                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| **Người viết**   | **TV6** — QA Automation & PM                                                                   |
| **Người review** | **TV4** (FE Lead), **TV1** (BE Lead)                                                           |
| **Tài liệu gốc** | `docs/USER_STORIES.md`, `tests/TEST_PLAN.md` (mục 8, 9), `docs/api/openapi.yaml` 2.0.0         |
| **Phạm vi**      | 28 màn hình trên `main` và 4 màn thu phí ở PR #70, #71, #72; 55 User Story; NFR-01, 02, 05, 09 |
| **Cập nhật**     | 23/12/2026                                                                                     |

---

## 1. Cách dùng

- Test case thủ công chỉ kiểm tra những gì **người dùng nhìn thấy và thao tác** trên giao diện: luồng màn hình, ẩn hiện nút theo vai trò, thông báo lỗi, định dạng tiền và ngày, in, tải file, hiển thị trên các kích thước màn hình. Mã lỗi, schema và số liệu chi tiết của API đã có Integration Test tự động (`backend/tests/integration/`), ở đây không lặp lại.
- Mỗi lần chạy, ghi vào cột **Kết quả**: `Đạt`, `Lỗi #<issue>` hoặc `Chặn` (không chạy được, ghi lý do). Số liệu tổng hợp được chép sang Test Execution Report trong `tests/reports/`.
- Ca có cột **Màn** ghi `PR #7x` chỉ chạy được sau khi PR đó merge.
- **Ưu tiên:** `Cao` là chức năng chính hoặc liên quan tiền và phân quyền, chạy ở mọi vòng Regression. `TB` chạy ở vòng đầu và khi màn đó có thay đổi. `Thấp` là giao diện, chạy khi có thời gian.

### 1.1. Môi trường và dữ liệu

| Mục          | Giá trị                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Trình duyệt  | Chrome bản mới (chính), Edge bản mới (phụ)                                                                               |
| Kích thước   | Desktop 1440px, Tablet 768px, Mobile 375px (DevTools)                                                                    |
| Bản chạy     | Bản deploy Vercel + Render. Trước khi có link: `npm run dev` ở `frontend/` và `backend/` trên máy, database đã chạy seed |
| Tài khoản    | `admin` (ADMIN), `accountant` (ACCOUNTANT), `staff` (STAFF). Mật khẩu seed lấy từ trưởng nhóm, không ghi vào tài liệu    |
| Dữ liệu seed | Xem bảng dưới                                                                                                            |

| Dữ liệu seed   | Chi tiết                                                                                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Căn hộ         | `601`, `K101`, `P3001` đang ở; `602` trống                                                                                                                  |
| Hộ khẩu        | `HK-601` (chủ hộ Nguyễn Văn An, vợ Lê Thị Dung), `HK-K101` (Trần Thị Bình), `HK-P3001` (Phạm Minh Cường)                                                    |
| Kỳ thu         | `2026-10` đang mở, 3 hóa đơn: `HK-601` đã nộp đủ 1.966.000, `HK-K101` nộp một phần 2.000.000, `HK-P3001` chưa nộp                                           |
| Khoản thu      | Phí dịch vụ 5.000 đ/m², phí quản lý 7.000 đ/m², gửi xe máy 70.000 đ/xe, gửi ô tô 1.200.000 đ/xe, quỹ người nghèo (tự nguyện), điện, nước, internet (thu hộ) |
| Phương tiện    | 4 xe đang gửi (2 xe máy, 2 ô tô), 1 xe đã ngừng gửi                                                                                                         |
| Bảng kê thu hộ | Kỳ `2026-10` đã có đủ điện, nước, internet cho 3 căn đang ở                                                                                                 |

**Lưu ý dữ liệu:** nhiều ca thay đổi dữ liệu (thu tiền, hủy phiếu, chốt sổ). Chạy lại seed trước mỗi vòng. Ca chốt sổ (TC-BP-06) chạy cuối phân hệ Tài chính, hoặc tạo kỳ thu riêng để chốt.

---

## 2. Xác thực và phiên làm việc (P1)

| ID         | US     | Vai trò    | Các bước                                                                                 | Kết quả mong đợi                                                                                                    | Ưu tiên | Kết quả |
| ---------- | ------ | ---------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-AUTH-01 | US-01  | ADMIN      | Mở `/login`, nhập `admin` và mật khẩu đúng, bấm Đăng nhập                                | Vào Dashboard. Sidebar có đủ nhóm, có "Quản lý tài khoản" và "Nhật ký kiểm toán". Góc trên hiện tên, vai trò        | Cao     |         |
| TC-AUTH-02 | US-01  | ACCOUNTANT | Đăng nhập bằng `accountant`                                                              | Sidebar không có "Quản lý tài khoản", "Nhật ký kiểm toán", "Xuất cơ quan chức năng"                                 | Cao     |         |
| TC-AUTH-03 | US-01  | STAFF      | Đăng nhập bằng `staff`                                                                   | Sidebar không có "Quỹ tự nguyện", "Xuất báo cáo", "Tổng hợp phí gửi xe", "Import thu hộ dịch vụ", "Đối soát thu hộ" | Cao     |         |
| TC-AUTH-04 | US-01  | —          | Nhập đúng tên đăng nhập, sai mật khẩu                                                    | Ở lại trang đăng nhập, báo sai tên đăng nhập hoặc mật khẩu. Không cho biết tên đăng nhập có tồn tại hay không       | Cao     |         |
| TC-AUTH-05 | US-01  | —          | Để trống cả hai ô, bấm Đăng nhập                                                         | Báo lỗi ngay dưới ô, không gửi request (tab Network không có `POST /auth/login`)                                    | TB      |         |
| TC-AUTH-06 | US-02  | ADMIN      | Đăng nhập, bấm F5 ở một trang bất kỳ                                                     | Vẫn ở đúng trang, không bị đá về `/login`                                                                           | Cao     |         |
| TC-AUTH-07 | US-02  | ADMIN      | Đăng nhập, mở DevTools → Application → Cookies                                           | Cookie phiên có cờ `HttpOnly`. Trên bản deploy có thêm `Secure` và `SameSite=None` (NFR-01)                         | Cao     |         |
| TC-AUTH-08 | US-03  | STAFF      | Bấm Đăng xuất, sau đó bấm nút Back của trình duyệt                                       | Về `/login`. Back không vào lại được trang cũ, bị chuyển về `/login`                                                | Cao     |         |
| TC-AUTH-09 | US-01  | —          | Chưa đăng nhập, gõ thẳng `/households` lên thanh địa chỉ                                 | Bị chuyển về `/login`. Đăng nhập xong vào được trang                                                                | Cao     |         |
| TC-AUTH-10 | NFR-02 | ACCOUNTANT | Đăng nhập, gõ thẳng `/users`, sau đó `/reports/authority`                                | Cả hai lần đều bị chuyển về Dashboard, không thấy nội dung trang                                                    | Cao     |         |
| TC-AUTH-11 | NFR-02 | STAFF      | Gõ thẳng `/utilities/import`, `/parking-fees`, `/voluntary-campaigns`, `/reports/export` | Cả 4 lần đều bị chuyển về Dashboard                                                                                 | Cao     |         |

## 3. Hồ sơ, tài khoản, nhật ký (P1)

| ID        | US    | Vai trò | Các bước                                                                                           | Kết quả mong đợi                                                                             | Ưu tiên | Kết quả |
| --------- | ----- | ------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-USR-01 | US-04 | STAFF   | Vào "Hồ sơ cá nhân", sửa họ tên và số điện thoại `0912345678`, lưu                                 | Báo lưu thành công. Tên mới hiện ngay ở góc trên, F5 vẫn giữ                                 | TB      |         |
| TC-USR-02 | US-04 | STAFF   | Sửa số điện thoại thành `12345`, lưu                                                               | Báo "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0", không lưu                            | TB      |         |
| TC-USR-03 | US-05 | STAFF   | Đổi mật khẩu: nhập sai mật khẩu hiện tại                                                           | Báo sai mật khẩu hiện tại, mật khẩu không đổi                                                | Cao     |         |
| TC-USR-04 | US-05 | STAFF   | Đổi mật khẩu đúng (mật khẩu mới ≥ 8 ký tự), đăng xuất, đăng nhập bằng mật khẩu cũ rồi mật khẩu mới | Mật khẩu cũ bị từ chối, mật khẩu mới vào được. Sau ca này đổi lại mật khẩu seed              | Cao     |         |
| TC-USR-05 | US-06 | ADMIN   | Vào "Quản lý tài khoản", tìm theo tên, lọc theo vai trò                                            | Danh sách lọc đúng. Không có cột hay dữ liệu mật khẩu                                        | TB      |         |
| TC-USR-06 | US-07 | ADMIN   | Cấp tài khoản STAFF mới `staff.test01`                                                             | Báo thành công, tài khoản mới xuất hiện trong danh sách. Đăng nhập được bằng tài khoản này   | Cao     |         |
| TC-USR-07 | US-07 | ADMIN   | Cấp tài khoản trùng tên đăng nhập `staff`                                                          | Báo tên đăng nhập đã tồn tại, không tạo                                                      | TB      |         |
| TC-USR-08 | US-08 | ADMIN   | Đổi vai trò `staff.test01` sang ACCOUNTANT. Tài khoản đó đăng nhập lại                             | Sidebar của tài khoản đó đổi theo vai trò ACCOUNTANT                                         | Cao     |         |
| TC-USR-09 | US-08 | ADMIN   | Tab A: `staff.test01` đang đăng nhập. Tab B: ADMIN khóa tài khoản này. Tab A bấm sang trang khác   | Tab A bị đưa về `/login` và báo tài khoản đã bị khóa. Đăng nhập lại cũng bị từ chối (NFR-02) | Cao     |         |
| TC-USR-10 | US-08 | ADMIN   | Tìm tài khoản của chính mình trong danh sách                                                       | Không có nút khóa hoặc đổi vai trò cho chính mình, hoặc bấm thì bị từ chối kèm thông báo     | TB      |         |
| TC-AUD-01 | US-09 | ADMIN   | Sau TC-USR-06 và TC-USR-09, vào "Nhật ký kiểm toán", lọc theo khoảng ngày hôm nay                  | Có dòng tạo tài khoản và khóa tài khoản, đúng người thực hiện và thời gian                   | TB      |         |

## 4. Căn hộ, hộ khẩu (P2)

| ID        | US    | Vai trò    | Các bước                                                                                                  | Kết quả mong đợi                                                                                                  | Ưu tiên | Kết quả |
| --------- | ----- | ---------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-APT-01 | US-10 | STAFF      | Vào "Căn hộ", lọc theo tầng 6                                                                             | Chỉ còn căn `601`, `602`. `601` hiện "đang ở", `602` hiện "trống"                                                 | TB      |         |
| TC-APT-02 | US-11 | STAFF      | Thêm căn `701`, tầng 7, diện tích 75                                                                      | Báo thành công, căn mới hiện trong danh sách với trạng thái trống                                                 | Cao     |         |
| TC-APT-03 | US-11 | STAFF      | Thêm căn trùng mã `601`                                                                                   | Báo mã căn hộ đã tồn tại, không tạo                                                                               | TB      |         |
| TC-APT-04 | US-11 | STAFF      | Thêm căn với tầng 31, sau đó diện tích 0                                                                  | Lần 1 báo "Số tầng phải từ 1 đến 30". Lần 2 báo diện tích không hợp lệ                                            | TB      |         |
| TC-APT-05 | US-10 | ACCOUNTANT | Vào "Căn hộ"                                                                                              | Xem được danh sách, không có nút Thêm (chỉ xem)                                                                   | Cao     |         |
| TC-HH-01  | US-12 | STAFF      | Vào "Hộ khẩu", tìm `HK-601`, mở chi tiết                                                                  | Chi tiết có căn hộ, địa chỉ, ngày chuyển đến dạng dd/mm/yyyy, danh sách 2 nhân khẩu, chủ hộ được đánh dấu         | Cao     |         |
| TC-HH-02  | US-13 | STAFF      | Tạo hộ khẩu `HK-602` vào căn `602`, nhập chủ hộ mới (họ tên, CCCD 12 số, ngày sinh)                       | Báo thành công. Chi tiết hộ có chủ hộ. Quay lại "Căn hộ" thấy `602` chuyển sang đang ở                            | Cao     |         |
| TC-HH-03  | US-13 | STAFF      | Mở form tạo hộ khẩu, xem danh sách chọn căn hộ                                                            | Chỉ có căn đang trống, không có `601`, `K101`, `P3001`                                                            | TB      |         |
| TC-HH-04  | US-13 | STAFF      | Tạo hộ khẩu, CCCD chủ hộ trùng CCCD của Nguyễn Văn An                                                     | Báo CCCD đã tồn tại. Không có hộ mới, căn hộ vẫn trống (không ghi dở, NFR-04)                                     | Cao     |         |
| TC-HH-05  | US-13 | STAFF      | Tạo hộ khẩu, CCCD `1234567`                                                                               | Báo "CCCD phải gồm từ 9 đến 12 chữ số"                                                                            | TB      |         |
| TC-HH-06  | US-14 | STAFF      | Sửa địa chỉ của `HK-K101`, lưu                                                                            | Báo thành công, địa chỉ mới hiện ở chi tiết và danh sách                                                          | TB      |         |
| TC-HH-07  | US-14 | STAFF      | Ghi nhận cả hộ `HK-602` (tạo ở TC-HH-02) chuyển đi, nhập ngày chuyển đi                                   | Hộ chuyển sang "đã chuyển đi", căn `602` về trống. Nhân khẩu của hộ không còn ở danh sách đang cư trú (BUG-IT-04) | Cao     |         |
| TC-HH-08  | US-14 | STAFF      | Mở lại chi tiết hộ đã chuyển đi ở TC-HH-07                                                                | Không còn nút Sửa, Tách hộ, Đổi chủ hộ, Thêm nhân khẩu (BUG-IT-02)                                                | TB      |         |
| TC-HH-09  | US-15 | STAFF      | Tách hộ `HK-601`: chọn Lê Thị Dung sang hộ mới `HK-601B`, chọn căn `701` (TC-APT-02), Dung làm chủ hộ mới | Báo thành công. `HK-601` còn 1 người, `HK-601B` có Dung là chủ hộ, căn `701` chuyển sang đang ở                   | Cao     |         |
| TC-HH-10  | US-15 | STAFF      | Mở form tách hộ `HK-601`                                                                                  | Không chọn được chủ hộ hiện tại để tách đi                                                                        | TB      |         |
| TC-HH-11  | US-16 | STAFF      | Thêm 1 người vào `HK-K101` (TC-RSD-02), sau đó đổi chủ hộ sang người này                                  | Chủ hộ mới được đánh dấu, chủ hộ cũ chuyển thành thành viên, có ghi quan hệ mới                                   | Cao     |         |
| TC-HH-12  | US-12 | ACCOUNTANT | Mở chi tiết `HK-601`                                                                                      | Xem được, không có nút Sửa, Tách hộ, Đổi chủ hộ, Thêm nhân khẩu                                                   | Cao     |         |

## 5. Nhân khẩu, tạm trú tạm vắng, xuất cơ quan chức năng (P2)

| ID        | US    | Vai trò    | Các bước                                                                                     | Kết quả mong đợi                                                                                     | Ưu tiên | Kết quả |
| --------- | ----- | ---------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-RSD-01 | US-17 | STAFF      | Vào "Nhân khẩu", tìm theo họ tên "An", sau đó theo CCCD                                      | Ra đúng Nguyễn Văn An, có cột hộ khẩu, căn hộ                                                        | TB      |         |
| TC-RSD-02 | US-18 | STAFF      | Thêm nhân khẩu mới vào `HK-K101`, quan hệ "Con"                                              | Báo thành công. Chi tiết `HK-K101` có thêm người này                                                 | Cao     |         |
| TC-RSD-03 | US-18 | STAFF      | Thêm nhân khẩu có ngày sinh sau hôm nay                                                      | Báo ngày sinh không hợp lệ, không tạo                                                                | TB      |         |
| TC-RSD-04 | US-19 | STAFF      | Sửa nghề nghiệp, nơi làm việc của người vừa thêm                                             | Lưu thành công, chi tiết hiện giá trị mới                                                            | TB      |         |
| TC-RSD-05 | US-20 | STAFF      | Ghi nhận người vừa thêm chuyển đi, nhập ngày và nơi chuyển đến                               | Người đó không còn trong danh sách đang cư trú của `HK-K101` (BUG-IT-03)                             | Cao     |         |
| TC-RSD-06 | US-20 | STAFF      | Thử ghi nhận chủ hộ `HK-P3001` chuyển đi                                                     | Bị chặn, báo cần đổi chủ hộ trước                                                                    | Cao     |         |
| TC-RSD-07 | US-21 | ACCOUNTANT | Vào "Biến động nhân khẩu", lọc khoảng ngày hôm nay                                           | Có các biến động của TC-RSD-02, TC-RSD-05, TC-HH-09, TC-HH-11, đúng loại và ngày                     | TB      |         |
| TC-RSD-08 | US-17 | ACCOUNTANT | Vào "Nhân khẩu"                                                                              | Xem và tìm được, không có nút Thêm, Sửa, Chuyển đi                                                   | Cao     |         |
| TC-TMP-01 | US-22 | STAFF      | Vào "Tạm trú / Tạm vắng", khai báo tạm vắng cho Nguyễn Văn An, từ hôm nay đến 30 ngày sau    | Báo thành công, dòng mới có trạng thái hiệu lực, ngày dạng dd/mm/yyyy                                | Cao     |         |
| TC-TMP-02 | US-22 | STAFF      | Khai báo tạm trú cho người ngoài (không có trong hệ thống): họ tên, CCCD, địa chỉ thường trú | Báo thành công                                                                                       | TB      |         |
| TC-TMP-03 | US-22 | STAFF      | Khai báo với ngày kết thúc trước ngày bắt đầu                                                | Báo lỗi ngày, không tạo                                                                              | TB      |         |
| TC-TMP-04 | US-23 | STAFF      | Gia hạn khai báo TC-TMP-01 thêm 15 ngày                                                      | Ngày kết thúc mới hiện đúng                                                                          | TB      |         |
| TC-TMP-05 | US-23 | STAFF      | Hủy khai báo TC-TMP-02                                                                       | Trạng thái đổi sang "đã hủy", không còn nút gia hạn                                                  | TB      |         |
| TC-EXP-01 | US-24 | STAFF      | Vào "Xuất cơ quan chức năng", tải file Excel                                                 | Tải về file `.xlsx` mở được, tiếng Việt không lỗi font, có đủ hộ đang cư trú và nhân khẩu, ngày đúng | Cao     |         |
| TC-EXP-02 | US-24 | ADMIN      | Xuất file sau khi chạy TC-HH-07                                                              | Hộ đã chuyển đi không có trong file                                                                  | TB      |         |

## 6. Khoản thu, quỹ tự nguyện (P3)

| ID        | US    | Vai trò    | Các bước                                                                       | Kết quả mong đợi                                                                                      | Ưu tiên | Kết quả |
| --------- | ----- | ---------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-FEE-01 | US-25 | STAFF      | Vào "Khoản thu"                                                                | Thấy danh mục và đơn giá, tiền có dấu chấm ngăn cách (`5.000`). Không có nút Thêm, Sửa, Ngừng áp dụng | Cao     |         |
| TC-FEE-02 | US-26 | ACCOUNTANT | Thêm khoản thu bắt buộc mới, mã `GARBAGE_FEE`, 20.000 đ/hộ                     | Báo thành công, khoản mới hiện trong danh sách                                                        | Cao     |         |
| TC-FEE-03 | US-26 | ACCOUNTANT | Thêm khoản thu trùng mã `SERVICE_FEE`                                          | Báo mã đã tồn tại                                                                                     | TB      |         |
| TC-FEE-04 | US-26 | ACCOUNTANT | Nhập đơn giá âm                                                                | Báo "Đơn giá không được âm"                                                                           | TB      |         |
| TC-FEE-05 | US-26 | ACCOUNTANT | Sửa đơn giá phí dịch vụ 5.000 → 6.000                                          | Lưu thành công. Hóa đơn đã phát hành của kỳ `2026-10` không đổi số tiền                               | Cao     |         |
| TC-FEE-06 | US-27 | ADMIN      | Vào lịch sử đơn giá (`/fee-types/history`)                                     | Có dòng 5.000 → 6.000 của TC-FEE-05, đúng người sửa và thời gian                                      | TB      |         |
| TC-FEE-07 | US-26 | ACCOUNTANT | Ngừng áp dụng `GARBAGE_FEE`                                                    | Khoản thu chuyển sang ngừng áp dụng, không còn được chọn khi phát hành kỳ mới                         | TB      |         |
| TC-VOL-01 | US-28 | ACCOUNTANT | Vào "Quỹ tự nguyện", tạo đợt "Ủng hộ bão lũ 2026", có ngày bắt đầu và kết thúc | Báo thành công, đợt mới hiện với tổng đã thu 0                                                        | Cao     |         |
| TC-VOL-02 | US-28 | ACCOUNTANT | Tạo đợt với ngày kết thúc trước ngày bắt đầu                                   | Báo lỗi ngày                                                                                          | TB      |         |
| TC-VOL-03 | US-29 | ACCOUNTANT | Sau TC-PAY-07, xem lại đợt "Ủng hộ bão lũ 2026"                                | Tổng đã thu và số hộ đã đóng tăng đúng số vừa thu                                                     | Cao     |         |

## 7. Kỳ thu, hóa đơn (P3)

| ID       | US    | Vai trò    | Các bước                                                                    | Kết quả mong đợi                                                                                                   | Ưu tiên | Kết quả |
| -------- | ----- | ---------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------- | ------- |
| TC-BP-01 | US-30 | ACCOUNTANT | Vào "Kỳ thu và hóa đơn", tạo kỳ `2026-11` tháng 11/2026, hạn nộp 15/12/2026 | Báo thành công, kỳ mới ở trạng thái đang mở, chưa có hóa đơn                                                       | Cao     |         |
| TC-BP-02 | US-30 | ACCOUNTANT | Tạo kỳ trùng tháng 10/2026                                                  | Báo kỳ thu của tháng này đã tồn tại                                                                                | TB      |         |
| TC-BP-03 | US-31 | ACCOUNTANT | Mở kỳ `2026-11`, bấm phát hành hóa đơn, xác nhận                            | Mỗi hộ đang cư trú có 1 hóa đơn chưa nộp. Hộ đã chuyển đi (TC-HH-07) không có hóa đơn                              | Cao     |         |
| TC-BP-04 | US-31 | ACCOUNTANT | Bấm phát hành lần nữa cho kỳ `2026-11`                                      | Không tạo thêm hóa đơn trùng, báo đã phát hành hoặc chỉ thêm hộ mới                                                | Cao     |         |
| TC-BP-05 | US-32 | STAFF      | Mở hóa đơn của `HK-601` kỳ `2026-10`                                        | Xem được từng dòng phí, đơn giá, số lượng, thành tiền, tổng 1.966.000, trạng thái đã nộp đủ. Không có nút thu tiền | Cao     |         |
| TC-BP-06 | US-33 | ACCOUNTANT | Chốt sổ kỳ `2026-11`, xác nhận                                              | Kỳ chuyển sang "đã chốt sổ". Không còn nút phát hành, tính phí gửi xe, nhập bảng kê cho kỳ này                     | Cao     |         |
| TC-BP-07 | US-33 | ACCOUNTANT | Mở trang thu tiền, tìm hóa đơn của kỳ vừa chốt                              | Không thu được tiền vào kỳ đã chốt sổ, có thông báo rõ lý do                                                       | Cao     |         |
| TC-BP-08 | US-30 | STAFF      | Vào "Kỳ thu và hóa đơn"                                                     | Xem được danh sách kỳ và hóa đơn, không có nút Tạo kỳ, Phát hành, Chốt sổ                                          | Cao     |         |

## 8. Thu tiền, biên lai, lịch sử, hủy phiếu (P4)

Các ca TC-PAY, TC-RCP, TC-HIS, TC-VOID dùng màn ở PR #70, #71, #72.

| ID         | US    | Vai trò    | Màn    | Các bước                                                                         | Kết quả mong đợi                                                                                                               | Ưu tiên | Kết quả |
| ---------- | ----- | ---------- | ------ | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------- | ------- |
| TC-PAY-01  | US-34 | ACCOUNTANT | PR #71 | Vào `/payments/collect`, tìm hóa đơn `HK-P3001` kỳ `2026-10`                     | Hiện chủ hộ, căn hộ, kỳ thu, tổng tiền và còn nợ bằng tổng tiền                                                                | Cao     |         |
| TC-PAY-02  | US-34 | ACCOUNTANT | PR #71 | Thu một phần 500.000, tiền mặt, nhập tên người nộp, xác nhận                     | Báo thành công kèm mã phiếu. Hóa đơn chuyển "nộp một phần", còn nợ giảm đúng 500.000 ngay trên màn (BUG-IT-06)                 | Cao     |         |
| TC-PAY-03  | US-34 | ACCOUNTANT | PR #71 | Thu tiếp đúng số còn nợ, chuyển khoản                                            | Hóa đơn chuyển "đã nộp đủ", không còn nút thu                                                                                  | Cao     |         |
| TC-PAY-04  | US-34 | ACCOUNTANT | PR #71 | Với `HK-K101`, nhập số tiền lớn hơn còn nợ                                       | Báo "Số tiền vượt quá công nợ còn lại", nút xác nhận không gửi                                                                 | Cao     |         |
| TC-PAY-05  | US-34 | ACCOUNTANT | PR #71 | Nhập số tiền `0`, `-1000`, `1500.5`; để trống tên người nộp                      | Báo "Số tiền phải là số nguyên dương" và "Nhập tên người nộp."                                                                 | TB      |         |
| TC-PAY-06  | US-35 | ACCOUNTANT | PR #71 | Thu 100.000 cho `HK-K101`, bấm nút xác nhận 2 lần thật nhanh                     | Chỉ có 1 phiếu, còn nợ chỉ giảm 100.000. Nút chuyển "Đang ghi phiếu…" và bị khóa trong lúc chờ (NFR-05)                        | Cao     |         |
| TC-PAY-07  | US-36 | ACCOUNTANT | PR #71 | Ghi nhận `HK-601` đóng 200.000 cho đợt "Ủng hộ bão lũ 2026"                      | Báo thành công. Phiếu ghi là quỹ tự nguyện, không làm thay đổi hóa đơn của hộ                                                  | Cao     |         |
| TC-PAY-08  | US-35 | ACCOUNTANT | PR #71 | DevTools → Network → Offline, bấm xác nhận thu 50.000, bật mạng lại, bấm gửi lại | Màn báo chưa xác định đã ghi phiếu hay chưa và gợi ý gửi lại đúng giao dịch. Sau khi gửi lại chỉ có 1 phiếu                    | TB      |         |
| TC-PAY-09  | US-53 | ACCOUNTANT | PR #71 | Sau TC-PRK-02 và TC-UTL-06, mở hóa đơn kỳ `2026-11` của `HK-601`, thu đủ một lần | Một phiếu duy nhất trả hết phí quản lý, gửi xe, điện, nước, internet. Hóa đơn đã nộp đủ                                        | Cao     |         |
| TC-RCP-01  | US-37 | ACCOUNTANT | PR #70 | Sau TC-PAY-02, mở biên lai của phiếu vừa thu                                     | Có mã phiếu, hộ, căn hộ, kỳ thu, số tiền có dấu chấm, phương thức, ngày thu, người nộp, người thu                              | Cao     |         |
| TC-RCP-02  | US-37 | ACCOUNTANT | PR #70 | Bấm in (Ctrl+P), xem bản xem trước khổ A5 hoặc A4                                | Chỉ in phần biên lai, không có Sidebar và nút. Vừa một trang                                                                   | TB      |         |
| TC-RCP-03  | US-37 | STAFF      | PR #70 | Mở biên lai của phiếu đã hủy ở TC-VOID-01                                        | Có dấu "ĐÃ HỦY" rõ ràng                                                                                                        | TB      |         |
| TC-HIS-01  | US-38 | STAFF      | PR #72 | Vào `/payments/history`, tìm `HK-P3001`                                          | Thấy 2 phiếu của TC-PAY-02 và TC-PAY-03, đúng ngày, số tiền, trạng thái "Đã thu". Không có nút Hủy phiếu                       | Cao     |         |
| TC-HIS-02  | US-38 | ACCOUNTANT | PR #72 | Mở tab lịch sử nộp tiền trong chi tiết hộ `HK-K101`                              | Có đủ phiếu đã thu của hộ, không trống (BUG-IT-05)                                                                             | Cao     |         |
| TC-HIS-03  | US-38 | ACCOUNTANT | PR #72 | Lọc trạng thái "Đã hủy", phương thức "Chuyển khoản"                              | Chỉ còn phiếu đúng cả 2 điều kiện                                                                                              | TB      |         |
| TC-VOID-01 | US-39 | ACCOUNTANT | PR #72 | Hủy phiếu 500.000 của TC-PAY-02, lý do "Ghi nhầm số tiền"                        | Phiếu chuyển "Đã hủy". Hóa đơn `HK-P3001` quay về "nộp một phần", còn nợ tăng lại đúng 500.000, phiếu của TC-PAY-03 giữ nguyên | Cao     |         |
| TC-VOID-02 | US-39 | ACCOUNTANT | PR #72 | Hủy phiếu với lý do "ab"                                                         | Báo "Lý do cần từ 3 đến 500 ký tự.", không hủy                                                                                 | TB      |         |
| TC-VOID-03 | US-39 | ACCOUNTANT | PR #72 | Mở lại phiếu đã hủy                                                              | Không còn nút Hủy phiếu                                                                                                        | TB      |         |
| TC-VOID-04 | US-40 | ADMIN      | PR #72 | Vào `/payments/voided`                                                           | Có phiếu của TC-VOID-01 với lý do, ngày hủy, người hủy                                                                         | TB      |         |

## 9. Dashboard, công nợ, xuất báo cáo (P5)

| ID        | US    | Vai trò    | Các bước                                                             | Kết quả mong đợi                                                                                                | Ưu tiên | Kết quả |
| --------- | ----- | ---------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-STA-01 | US-41 | ADMIN      | Trên seed chưa đổi, mở Dashboard                                     | Số căn hộ, số hộ, số nhân khẩu khớp màn "Căn hộ", "Hộ khẩu", "Nhân khẩu". Tiền đã thu kỳ `2026-10` là 3.966.000 | Cao     |         |
| TC-STA-02 | US-41 | ACCOUNTANT | Mở Dashboard trước và sau TC-PAY-02                                  | Tiền đã thu tăng 500.000, công nợ giảm 500.000 sau khi tải lại                                                  | Cao     |         |
| TC-STA-03 | US-42 | ACCOUNTANT | Xem biểu đồ theo kỳ thu và theo quỹ trên Dashboard, rê chuột lên cột | Có nhãn trục, chú thích, tooltip hiện số tiền có dấu chấm                                                       | TB      |         |
| TC-STA-04 | US-41 | STAFF      | Mở Dashboard                                                         | Chỉ có KPI, không có biểu đồ theo kỳ thu và theo quỹ                                                            | Cao     |         |
| TC-STA-05 | US-43 | STAFF      | Vào "Tra cứu công nợ", lọc kỳ `2026-10`                              | Có `HK-K101` và `HK-P3001` với số còn nợ đúng. Không có `HK-601`                                                | Cao     |         |
| TC-STA-06 | US-43 | ACCOUNTANT | Lọc trạng thái "nộp một phần"                                        | Chỉ còn `HK-K101`                                                                                               | TB      |         |
| TC-RPT-01 | US-44 | ACCOUNTANT | Vào "Xuất báo cáo", chọn kỳ `2026-10`, xuất sổ thu phí tháng         | Tải về `.xlsx` mở được, có đủ hộ, phải thu, đã thu, còn nợ. Dòng tổng khớp Dashboard                            | Cao     |         |
| TC-RPT-02 | US-45 | ACCOUNTANT | Xuất sổ quỹ tự nguyện của đợt "Ủng hộ bão lũ 2026"                   | File theo mẫu Hình 1-1: mỗi hộ một dòng, cột số tiền, cột ký nhận. Có khoản 200.000 của `HK-601`                | Cao     |         |
| TC-RPT-03 | US-44 | ADMIN      | Xuất khi kỳ không có hóa đơn (kỳ mới tạo chưa phát hành)             | Báo không có dữ liệu hoặc tải file chỉ có tiêu đề, không lỗi trắng trang                                        | Thấp    |         |

## 10. Phương tiện, phí gửi xe (P6, v2.0)

| ID        | US    | Vai trò    | Các bước                                                      | Kết quả mong đợi                                                                                                                               | Ưu tiên | Kết quả |
| --------- | ----- | ---------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-VEH-01 | US-46 | STAFF      | Vào "Phương tiện gửi xe"                                      | Thấy 5 xe, 4 "Đang gửi", 1 "Đã ngừng gửi". Có ô tìm biển số, lọc hộ khẩu, loại xe, trạng thái                                                  | Cao     |         |
| TC-VEH-02 | US-46 | STAFF      | Đăng ký xe máy cho `HK-P3001`, biển `29B1-234.56`             | Báo "Đã đăng ký phương tiện gửi xe mới.", xe mới ở trạng thái "Đang gửi"                                                                       | Cao     |         |
| TC-VEH-03 | US-46 | STAFF      | Đăng ký xe trùng biển số của một xe đang gửi                  | Báo biển số đã được đăng ký, không tạo                                                                                                         | Cao     |         |
| TC-VEH-04 | US-46 | STAFF      | Đăng ký biển `29a 123`, sau đó `29A`                          | Lần 1 hệ thống tự viết hoa hoặc báo "Biển số xe chỉ gồm chữ cái, chữ số, dấu gạch ngang và dấu chấm". Lần 2 báo "Biển số xe tối thiểu 4 ký tự" | TB      |         |
| TC-VEH-05 | US-46 | STAFF      | Sửa loại xe của xe vừa đăng ký từ xe máy sang ô tô            | Báo "Đã cập nhật thông tin phương tiện.", cột loại xe đổi                                                                                      | TB      |         |
| TC-VEH-06 | US-47 | STAFF      | Bấm "Ngừng gửi" xe của TC-VEH-02, nhập ngày ngừng gửi         | Báo "Đã ghi nhận ngừng gửi phương tiện.", trạng thái "Đã ngừng gửi", cột ngày ngừng gửi có giá trị, không còn nút Sửa                          | Cao     |         |
| TC-VEH-07 | US-46 | ACCOUNTANT | Vào "Phương tiện gửi xe"                                      | Có nhãn "Chế độ chỉ xem", không có nút đăng ký, Sửa, Ngừng gửi                                                                                 | Cao     |         |
| TC-VEH-08 | US-46 | STAFF      | Tìm biển số không tồn tại                                     | Hiện "Không tìm thấy phương tiện phù hợp bộ lọc"                                                                                               | Thấp    |         |
| TC-PRK-01 | US-49 | ACCOUNTANT | Vào "Tổng hợp phí gửi xe", chọn kỳ `2026-11`                  | Bảng theo hộ: số xe đang gửi, phí dự kiến. Tổng dự kiến = số xe máy × 70.000 + số ô tô × 1.200.000                                             | Cao     |         |
| TC-PRK-02 | US-48 | ACCOUNTANT | Bấm tính phí gửi xe cho kỳ `2026-11`, bấm "Xác nhận tính phí" | Hiện "Kết quả tính phí gửi xe" với số hộ đã xử lý và số hóa đơn cập nhật. Hóa đơn của `HK-601` có thêm dòng gửi xe                             | Cao     |         |
| TC-PRK-03 | US-48 | ACCOUNTANT | Bấm tính phí lần nữa cho cùng kỳ                              | Tổng tiền hóa đơn không bị cộng gấp đôi                                                                                                        | Cao     |         |
| TC-PRK-04 | US-48 | ACCOUNTANT | Chọn kỳ đã chốt sổ (TC-BP-06)                                 | Nút tính phí bị khóa, hoặc bấm thì báo không tính được cho kỳ đã chốt                                                                          | TB      |         |

## 11. Thu hộ điện, nước, internet (P6, v2.0)

| ID        | US    | Vai trò    | Các bước                                                                                                            | Kết quả mong đợi                                                                                                                                 | Ưu tiên | Kết quả |
| --------- | ----- | ---------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------- | ------- |
| TC-UTL-01 | US-50 | ACCOUNTANT | Vào "Import thu hộ dịch vụ", bấm "Tải mẫu Excel (.xlsx)", sau đó "Tải mẫu CSV (.csv)"                               | Tải về 2 file. File Excel mở được, có cột mã căn hộ, loại dịch vụ, số tiền và dòng ví dụ. File CSV mở bằng Excel không lỗi tiếng Việt            | Cao     |         |
| TC-UTL-02 | US-51 | ACCOUNTANT | Chọn kỳ `2026-11`, tải lên file mẫu điền 3 dòng hợp lệ (điện, nước, internet cho `601`), bấm "Kiểm tra & Xem trước" | Bảng xem trước: 3 dòng hợp lệ, 0 dòng lỗi, tổng tiền đúng                                                                                        | Cao     |         |
| TC-UTL-03 | US-51 | ACCOUNTANT | Tải lên file có dòng mã căn hộ `999`, dòng số tiền âm, dòng loại dịch vụ `GAS`                                      | Các dòng này hiện "Lỗi dữ liệu" kèm số dòng và lý do. Dòng hợp lệ vẫn được giữ                                                                   | Cao     |         |
| TC-UTL-04 | US-51 | ACCOUNTANT | Tải lên file có 2 dòng cùng căn, cùng loại dịch vụ                                                                  | Dòng sau hiện "Trùng lặp" / "Sẽ bỏ qua (trùng)"                                                                                                  | TB      |         |
| TC-UTL-05 | US-51 | ACCOUNTANT | Tải lên file 0 byte, sau đó file lớn hơn 5 MB                                                                       | Lần 1 báo "File tải lên đang trống (0 B). Vui lòng kiểm tra lại.". Lần 2 báo "Kích thước file vượt quá giới hạn tối đa 5 MB."                    | TB      |         |
| TC-UTL-06 | US-52 | ACCOUNTANT | Sau TC-UTL-02, bấm "Xác nhận phát hành", xác nhận                                                                   | Hiện kết quả: số bản ghi đã phát hành, số hóa đơn ảnh hưởng, tổng tiền thu hộ. Hóa đơn `HK-601` kỳ `2026-11` có thêm 3 dòng điện, nước, internet | Cao     |         |
| TC-UTL-07 | US-52 | ACCOUNTANT | Tải lại đúng file đó và phát hành lần nữa                                                                           | 3 dòng báo trùng, "Bản ghi trùng đã bỏ qua" = 3, hóa đơn không cộng thêm                                                                         | Cao     |         |
| TC-UTL-08 | US-51 | ACCOUNTANT | Tải lên file chỉ toàn dòng lỗi rồi bấm "Xác nhận phát hành"                                                         | Nút bị khóa hoặc báo cần ít nhất 1 dòng hợp lệ                                                                                                   | TB      |         |
| TC-UTL-09 | US-52 | ACCOUNTANT | Tải lên 1 dòng cho căn trống `602`, phát hành                                                                       | Ghi nhận theo kết luận của TV3: hoặc báo lỗi căn trống, hoặc ghi bản kê nhưng không có hóa đơn (đang chờ TV3 chốt)                               | Thấp    |         |
| TC-REC-01 | US-54 | ACCOUNTANT | Vào "Đối soát thu hộ", chọn kỳ `2026-10`                                                                            | Có ghi chú "Không tính vào doanh thu BQT". Tiền thu hộ hiện tách riêng với doanh thu BQT, chia theo IMPORTED, BILLED, PAID                       | Cao     |         |
| TC-REC-02 | US-54 | ACCOUNTANT | So doanh thu BQT trên "Đối soát thu hộ" với tiền đã thu trên Dashboard cùng kỳ                                      | Doanh thu BQT không gồm tiền điện, nước, internet                                                                                                | Cao     |         |
| TC-REC-03 | US-55 | ACCOUNTANT | Chọn định dạng Excel, bấm "Xuất bảng đối soát"                                                                      | Tải về `.xlsx` mở được, mỗi căn một dòng theo loại dịch vụ, tổng khớp số trên màn                                                                | Cao     |         |
| TC-REC-04 | US-55 | ADMIN      | Chọn "Tất cả kỳ thu", xuất bảng đối soát                                                                            | File có dữ liệu của mọi kỳ, có cột kỳ thu                                                                                                        | TB      |         |

## 12. Giao diện và phi chức năng (NFR-09)

| ID       | US     | Vai trò    | Các bước                                                                    | Kết quả mong đợi                                                                               | Ưu tiên | Kết quả |
| -------- | ------ | ---------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------- | ------- |
| TC-UI-01 | NFR-09 | ADMIN      | Ở 1440px, đi qua toàn bộ mục trên Sidebar                                   | Mọi trang mở được, không có chữ tiếng Anh sót lại trên nút và tiêu đề, không lỗi trong Console | TB      |         |
| TC-UI-02 | NFR-09 | STAFF      | Ở 768px, mở "Hộ khẩu", "Nhân khẩu", "Phương tiện gửi xe"                    | Bảng cuộn ngang được, không tràn khỏi màn, nút vẫn bấm được                                    | TB      |         |
| TC-UI-03 | NFR-09 | ACCOUNTANT | Ở 375px, mở Sidebar bằng nút menu, vào trang thu tiền (PR #71)              | Sidebar mở dạng ngăn kéo và đóng được. Form thu tiền dùng được bằng một tay, không bị che      | TB      |         |
| TC-UI-04 | NFR-09 | ADMIN      | Kiểm tra định dạng ở danh sách hóa đơn, biên lai, Dashboard                 | Tiền dạng `1.966.000` hoặc `1.966.000 ₫`, ngày dạng dd/mm/yyyy, nhất quán giữa các trang       | TB      |         |
| TC-UI-05 | NFR-09 | STAFF      | Bấm Lưu ở một form khi tắt Backend (hoặc Network → Offline)                 | Hiện thông báo lỗi tiếng Việt dễ hiểu, form không mất dữ liệu đã nhập                          | TB      |         |
| TC-UI-06 | NFR-09 | ADMIN      | Mở một danh sách rỗng (lọc không ra kết quả) và lúc đang tải                | Có trạng thái "đang tải" và thông báo danh sách trống, không để trang trắng                    | Thấp    |         |
| TC-UI-07 | NFR-09 | ADMIN      | Dùng phím Tab đi qua form đăng nhập và form thêm hộ khẩu, nhấn Enter để gửi | Thứ tự Tab hợp lý, có viền focus, Enter gửi được form                                          | Thấp    |         |
| TC-UI-08 | NFR-06 | ACCOUNTANT | DevTools → Network, mở Dashboard và "Tra cứu công nợ" trên bản deploy       | Mỗi API dưới 500ms sau khi Render đã chạy (không tính lần đánh thức đầu tiên)                  | TB      |         |

---

## 13. Tổng hợp

| Phân hệ                                | Mục |   Số ca |    Cao |     TB |  Thấp |
| -------------------------------------- | --- | ------: | -----: | -----: | ----: |
| Xác thực, phiên làm việc               | 2   |      11 |     10 |      1 |     0 |
| Hồ sơ, tài khoản, nhật ký              | 3   |      11 |      5 |      6 |     0 |
| Căn hộ, hộ khẩu                        | 4   |      17 |      9 |      8 |     0 |
| Nhân khẩu, tạm trú tạm vắng, xuất CQCN | 5   |      15 |      6 |      9 |     0 |
| Khoản thu, quỹ tự nguyện               | 6   |      10 |      5 |      5 |     0 |
| Kỳ thu, hóa đơn                        | 7   |       8 |      7 |      1 |     0 |
| Thu tiền, biên lai, lịch sử, hủy phiếu | 8   |      19 |     11 |      8 |     0 |
| Dashboard, công nợ, xuất báo cáo       | 9   |       9 |      6 |      2 |     1 |
| Phương tiện, phí gửi xe (v2.0)         | 10  |      12 |      8 |      3 |     1 |
| Thu hộ điện, nước, internet (v2.0)     | 11  |      13 |      8 |      4 |     1 |
| Giao diện, phi chức năng               | 12  |       8 |      0 |      6 |     2 |
| **Tổng**                               |     | **133** | **75** | **53** | **5** |

- **v1.0:** 100 ca (mục 2 → 9, trong đó TC-PAY-09 thuộc US-53 của v2.0 nhưng nằm ở màn thu tiền). **v2.0:** 25 ca (mục 10, 11). Mục 12 (8 ca) chạy cho cả hai bản.
- **Phủ User Story:** cả 55 US đều có ít nhất 1 ca. Chi tiết US → ca nằm trong `tests/TRACEABILITY_MATRIX.md`.
- **Ca gắn với lỗi đã biết:** TC-HH-07 (BUG-IT-04), TC-HH-08 (BUG-IT-02), TC-RSD-05 (BUG-IT-03), TC-HIS-02 (BUG-IT-05), TC-PAY-02 (BUG-IT-06). Khi chạy, nếu lỗi chưa sửa thì ghi `Lỗi` kèm số issue, không ghi `Đạt`.
- **Ca phụ thuộc PR chưa merge:** 19 ca của mục 8 và TC-UI-03 cần PR #70, #71, #72. Trước khi merge, ghi `Chặn`.

## 14. Thứ tự chạy gợi ý

Các ca sau dùng dữ liệu do ca trước tạo ra, nên chạy theo thứ tự:

1. Mục 2, 3 (đăng nhập, tài khoản).
2. TC-APT-02 → TC-HH-02 → TC-HH-07 → TC-HH-09 → TC-RSD-02 → TC-HH-11 → TC-RSD-05.
3. TC-VOL-01 → TC-PAY-01 → TC-PAY-07 → TC-VOL-03 → TC-VOID-01 → TC-RCP-03.
4. TC-BP-01 → TC-BP-03 → TC-VEH-* → TC-PRK-01 → TC-PRK-02 → TC-UTL-02 → TC-UTL-06 → TC-PAY-09.
5. TC-BP-06, TC-BP-07, TC-PRK-04 (chốt sổ) chạy cuối cùng.
