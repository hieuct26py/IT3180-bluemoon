# USER STORIES — HỆ THỐNG QUẢN LÝ CHUNG CƯ & THU PHÍ BLUEMOON

| Thuộc tính | Thông tin |
|---|---|
| **Người chủ trì** | **TV6** — QA Automation & PM |
| **Người review** | **TV5** (Product Backlog), **TV2** (SRS) |
| **Phạm vi** | **55 User Stories** cho 21 PBI chức năng: 45 US ở Sprint 1 (v1.0, US-01 → US-45) và 10 US ở Sprint 2 (v2.0, US-46 → US-55) |
| **Tài liệu gốc** | `docs/PRODUCT_BACKLOG.md`, `docs/SRS.md`, `docs/api/openapi.yaml` |
| **Cập nhật** | 20/12/2026 (theo góp ý của TV4, TV5 ở PR #30) |

---

## 1. Cách đọc tài liệu

- **Mẫu câu:** "Là `<vai trò>`, tôi muốn `<chức năng>` để `<lợi ích>`".
- **Vai trò:** `ADMIN` là Trưởng BQT, `ACCOUNTANT` là Kế toán, `STAFF` là Nhân viên BQT.
- **Điểm (pts):** thang Fibonacci `1, 2, 3, 5, 8`. Tổng điểm các US của một PBI bằng đúng điểm PBI đó trong Product Backlog.
- **Điều kiện chấp nhận (AC):** mỗi dòng là một điều QA sẽ kiểm tra bằng Integration Test (Supertest) hoặc Manual Test Case. Mã lỗi và trường dữ liệu lấy theo `docs/api/openapi.yaml`.
- **Mọi US đều phải thỏa** Definition of Done trong `docs/PRODUCT_BACKLOG.md` (mục 1) và hai điều kiện chung sau, nên không ghi lại trong từng US:
  - Chưa đăng nhập thì trả `401 UNAUTHORIZED`. Sai vai trò thì trả `403 FORBIDDEN`.
  - Dữ liệu gửi lên sai định dạng thì trả `400 VALIDATION_ERROR` kèm lỗi theo từng trường, giao diện hiển thị lỗi tiếng Việt ngay dưới ô nhập.
- **Ký hiệu trạng thái contract:**
  - ✅ API đã có trong `openapi.yaml` trên `main`.
  - 🔄 API đã viết contract, đang chờ duyệt PR.
  - ⬜ API chưa có contract (đợt 3 hoặc v2.0).

---

## 2. Tổng hợp

| Epic | PBI | User Stories | Số US | Điểm | Sprint | Contract |
|---|---|---|---:|---:|---|:---:|
| **EP-01** Xác thực, Tài khoản & Kiểm toán | PBI-01 → PBI-04 | US-01 → US-09 | 9 | 16 | 1 | ✅ |
| **EP-02** Căn hộ, Hộ khẩu, Nhân khẩu & Tạm trú | PBI-05 → PBI-09 | US-10 → US-24 | 15 | 31 | 1 | ✅ |
| **EP-03** Khoản thu & Quỹ tự nguyện | PBI-10 → PBI-11 | US-25 → US-29 | 5 | 8 | 1 | ⬜ |
| **EP-04** Kỳ thu, Thu phí & Hủy phiếu | PBI-12 → PBI-14 | US-30 → US-40 | 11 | 26 | 1 | ⬜ |
| **EP-05** Dashboard, Công nợ & Báo cáo | PBI-15 → PBI-16 | US-41 → US-45 | 5 | 16 | 1 | ⬜ |
| **EP-06** Gửi xe & Thu hộ Điện–Nước–Internet | PBI-17 → PBI-21 | US-46 → US-55 | 10 | 33 | 2 | ⬜ |
| **Tổng** | 21 PBI | | **55** | **130** | | |

PBI-22 → PBI-24 (bảo mật và kiểm thử hồi quy, tài liệu, triển khai) là việc kỹ thuật của cả nhóm, không viết thành User Story. Các việc này nằm trong Sprint Backlog, còn yêu cầu phi chức năng ở mục 9.

---

## 3. Epic 1 — Xác thực, Tài khoản BQT & Kiểm toán (`EP-01`)

### PBI-01 — Đăng nhập, Đăng xuất & Làm mới phiên (5 pts)

#### US-01 — Đăng nhập theo vai trò
- **Câu chuyện:** Là thành viên BQT, tôi muốn đăng nhập bằng tên đăng nhập và mật khẩu để dùng các chức năng đúng với vai trò của mình.
- **PBI / FR:** PBI-01 / FR-01 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** cả 3
- **API:** `POST /api/auth/login` ✅ | **Màn hình:** `LoginPage.jsx`
- **AC:**
  - Đúng tài khoản và mật khẩu: trả `200`, đặt 2 cookie HttpOnly `accessToken` và `refreshToken`, giao diện chuyển sang trang chủ theo vai trò.
  - Sai tên đăng nhập, sai mật khẩu hoặc tài khoản đang bị khóa đều trả cùng lỗi `401 INVALID_CREDENTIALS`, để người ngoài không đoán được tài khoản nào tồn tại.
  - Gửi quá số lần cho phép trong 15 phút: trả `429 TOO_MANY_REQUESTS`.
  - Phản hồi không bao giờ chứa `passwordHash`.

#### US-02 — Giữ phiên làm việc không bị gián đoạn
- **Câu chuyện:** Là thành viên BQT, tôi muốn phiên đăng nhập tự gia hạn khi access token hết hạn để không bị mất dữ liệu đang nhập dở.
- **PBI / FR:** PBI-01 / FR-01 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** cả 3
- **API:** `POST /api/auth/refresh`, `GET /api/auth/me` ✅ | **Màn hình:** Axios client, `AuthContext`
- **AC:**
  - Refresh token hợp lệ và chưa bị thu hồi: cấp access token mới qua cookie.
  - Refresh token hết hạn hoặc đã thu hồi: trả `401 INVALID_TOKEN`, giao diện về trang đăng nhập.
  - Tài khoản bị khóa trong lúc đang dùng: trả `401 ACCOUNT_DISABLED`.
  - Chỉ request cần phiên mới tự refresh khi bị `401`. Không refresh với `/auth/login`, `/auth/logout` và `/auth/refresh`, nên sai mật khẩu đăng nhập trả `401` ngay.
  - Nhiều request cùng hết phiên thì dùng chung một lần refresh. Mỗi request chỉ được gửi lại tối đa một lần.
  - Tải lại trang (F5) vẫn giữ đăng nhập nhờ gọi `GET /api/auth/me` khi mở app.

#### US-03 — Đăng xuất an toàn
- **Câu chuyện:** Là thành viên BQT, tôi muốn đăng xuất để người khác dùng chung máy không vào được tài khoản của tôi.
- **PBI / FR:** PBI-01 / FR-01 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** cả 3
- **API:** `POST /api/auth/logout` ✅ | **Màn hình:** Header (menu tài khoản)
- **AC:**
  - Thu hồi refresh token hiện tại và xóa cả 2 cookie.
  - Sau khi đăng xuất, dùng lại refresh token cũ bị từ chối (`401`).

### PBI-02 — Hồ sơ cá nhân & Đổi mật khẩu (3 pts)

#### US-04 — Xem và sửa hồ sơ cá nhân
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem và sửa họ tên, email, số điện thoại của mình để BQT liên lạc đúng người.
- **PBI / FR:** PBI-02 / FR-02 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** cả 3
- **API:** `GET /api/auth/me`, `PATCH /api/users/profile` ✅ | **Màn hình:** `ProfileChangePasswordPage.jsx`
- **AC:**
  - Chỉ sửa được `fullName`, `email` và `phone`, gửi ít nhất một trường. Không tự đổi được `role`, `status` hay `username`.
  - Lưu thành công thì hiển thị Toast và thông tin mới ngay trên Header.

#### US-05 — Đổi mật khẩu
- **Câu chuyện:** Là thành viên BQT, tôi muốn tự đổi mật khẩu để giữ tài khoản an toàn.
- **PBI / FR:** PBI-02 / FR-02 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** cả 3
- **API:** `PATCH /api/auth/change-password` ✅ | **Màn hình:** `ProfileChangePasswordPage.jsx`
- **AC:**
  - Sai mật khẩu hiện tại: trả `400 INVALID_CURRENT_PASSWORD` (không phải `401`, để client không tự refresh phiên).
  - Thành công: cập nhật `passwordChangedAt`, thu hồi mọi phiên của tài khoản, xóa cookie và đưa về trang đăng nhập.
  - Giao diện báo lỗi ngay khi "Mật khẩu mới" và "Nhập lại mật khẩu" không khớp.

### PBI-03 — Quản lý tài khoản BQT & Soft-Disable (5 pts)

#### US-06 — Xem danh sách tài khoản
- **Câu chuyện:** Là `ADMIN`, tôi muốn xem và lọc danh sách tài khoản BQT để biết ai đang có quyền gì.
- **PBI / FR:** PBI-03 / FR-03 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** `ADMIN`
- **API:** `GET /api/users` ✅ | **Màn hình:** `UserManagementPage.jsx`
- **AC:**
  - Lọc theo `role`, `status`, tìm theo tên đăng nhập, họ tên hoặc email, có phân trang trong `meta`.
  - `ACCOUNTANT` và `STAFF` gọi API bị `403`, và không thấy mục này trên Sidebar.

#### US-07 — Cấp tài khoản mới
- **Câu chuyện:** Là `ADMIN`, tôi muốn cấp tài khoản cho nhân sự mới để họ đăng nhập và làm việc.
- **PBI / FR:** PBI-03 / FR-03 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`
- **API:** `POST /api/users` ✅ | **Màn hình:** `UserManagementPage.jsx` (Modal thêm)
- **AC:**
  - Tài khoản mới có `status = ACTIVE`, mật khẩu được băm bằng `bcryptjs`.
  - Trùng `username`: trả `409 DUPLICATE_ENTRY`.
  - Ghi Audit Log `ACCOUNT_CREATED`.

#### US-08 — Đổi vai trò, khóa và mở khóa tài khoản
- **Câu chuyện:** Là `ADMIN`, tôi muốn đổi vai trò hoặc khóa tài khoản của người đã nghỉ để họ không còn truy cập được hệ thống.
- **PBI / FR:** PBI-03 / FR-03, NFR-02 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`
- **API:** `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status` ✅ | **Màn hình:** `UserManagementPage.jsx` (ConfirmDialog)
- **AC:**
  - `ADMIN` không được đổi vai trò hay tự khóa chính mình (`409 CONFLICT`).
  - Khóa tài khoản thì thu hồi toàn bộ refresh token. Access token còn hạn bị chặn ngay ở request kế tiếp (`401 ACCOUNT_DISABLED`).
  - Không có chức năng xóa cứng tài khoản.
  - Ghi Audit Log `ACCOUNT_ROLE_UPDATED` hoặc `ACCOUNT_STATUS_CHANGED`.
  - Giao diện hỏi xác nhận trước khi khóa.

### PBI-04 — Tra cứu Nhật ký kiểm toán (3 pts)

#### US-09 — Tra cứu nhật ký kiểm toán
- **Câu chuyện:** Là `ADMIN`, tôi muốn tra cứu ai đã làm gì, lúc nào để kiểm tra khi có sai sót tiền hoặc nhân khẩu.
- **PBI / FR:** PBI-04 / FR-04 | **Ưu tiên:** Should Have | **Điểm:** 3 | **Vai trò:** `ADMIN`
- **API:** `GET /api/audit-logs` ✅ | **Màn hình:** `AuditLogPage.jsx`
- **AC:**
  - Lọc theo `actorId`, `action`, `entityType` và khoảng ngày `from`–`to`, có phân trang. Sắp xếp mới nhất trước.
  - Mỗi dòng có thời gian, người thực hiện, hành động, đối tượng và phần `detail` dễ đọc.
  - `to` trước `from`: trả `400`.

---

## 4. Epic 2 — Căn hộ, Hộ khẩu, Nhân khẩu & Tạm trú/Tạm vắng (`EP-02`)

### PBI-05 — Danh mục Căn hộ (5 pts)

#### US-10 — Xem danh sách căn hộ theo tầng
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem căn hộ theo tầng, loại và trạng thái để biết căn nào còn trống.
- **PBI / FR:** PBI-05 / FR-05 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** cả 3
- **API:** `GET /api/apartments` ✅ | **Màn hình:** `ApartmentListPage.jsx`
- **AC:**
  - Lọc theo `floor` (1–30), `type`, `status`, tìm theo mã căn hộ, có phân trang. Sắp xếp theo tầng rồi theo mã.
  - Trạng thái `VACANT` / `OCCUPIED` hiển thị bằng màu khác nhau.

#### US-11 — Thêm căn hộ
- **Câu chuyện:** Là `STAFF`, tôi muốn thêm căn hộ vào danh mục để gắn hộ khẩu và tính phí theo diện tích.
- **PBI / FR:** PBI-05 / FR-05 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `POST /api/apartments` ✅ | **Màn hình:** `ApartmentListPage.jsx` (Modal thêm)
- **AC:**
  - Kiểm tra `floor` từ 1 đến 30, `areaSqm > 0`, `type` thuộc `KIOSK`, `PODIUM`, `RESIDENTIAL`, `PENTHOUSE`.
  - Căn hộ mới luôn có `status = VACANT`.
  - Trùng `code`: trả `409 DUPLICATE_ENTRY`.
  - `ACCOUNTANT` bị `403`.
  - **Cần chốt:** SRS cho sửa căn hộ nhưng chưa có API sửa (xem mục 10).

### PBI-06 — Hồ sơ Hộ khẩu (5 pts)

#### US-12 — Xem danh sách và chi tiết hộ khẩu
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem danh sách hộ và chi tiết từng hộ để tra cứu nhanh ai đang ở căn nào.
- **PBI / FR:** PBI-06 / FR-06 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** cả 3
- **API:** `GET /api/households`, `GET /api/households/:id` ✅ | **Màn hình:** `HouseholdListPage.jsx`, `HouseholdDetailPage.jsx`
- **AC:**
  - Tìm theo mã hộ, mã căn hộ hoặc tên chủ hộ. Lọc theo `floor`, `status`.
  - Chi tiết hộ có thông tin căn hộ, chủ hộ và danh sách thành viên đang ở (`isActive = true`).
  - ID không tồn tại: trả `404 NOT_FOUND`.

#### US-13 — Tạo hộ khẩu kèm chủ hộ
- **Câu chuyện:** Là `STAFF`, tôi muốn tạo hộ khẩu mới kèm thông tin chủ hộ khi có gia đình chuyển đến.
- **PBI / FR:** PBI-06 / FR-06, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `POST /api/households` ✅ | **Màn hình:** `HouseholdListPage.jsx` (Modal tạo hộ)
- **AC:**
  - Bắt buộc có `headResident`, tạo hộ và chủ hộ trong cùng transaction nên không có hộ thiếu chủ.
  - Căn hộ chuyển sang `OCCUPIED`. Chủ hộ có bản ghi biến động `MOVE_IN`.
  - Trùng `householdCode` hoặc `cccd`: trả `409`. Căn hộ không tồn tại: trả `400 INVALID_REFERENCE`.
  - CCCD gồm từ 9 đến 12 chữ số, chấp nhận cả CMND cũ.

#### US-14 — Sửa hộ khẩu và ghi nhận cả hộ chuyển đi
- **Câu chuyện:** Là `STAFF`, tôi muốn sửa thông tin hộ hoặc ghi nhận cả hộ chuyển đi để dữ liệu cư trú luôn đúng.
- **PBI / FR:** PBI-06 / FR-06, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `PATCH /api/households/:id` ✅ | **Màn hình:** `HouseholdDetailPage.jsx`
- **AC:**
  - Sửa được `householdCode`, `moveInDate`, và `apartmentId` khi chọn nhầm căn. Căn mới chuyển `OCCUPIED`, căn cũ về `VACANT` nếu không còn hộ nào.
  - Gửi `status = MOVED_OUT` kèm `moveOutDate` (không trước `moveInDate`): mọi thành viên chuyển `MOVED_OUT` và có bản ghi biến động. Căn hộ về `VACANT` nếu không còn hộ nào.
  - Hộ đã chuyển đi không sửa được và không quay lại `ACTIVE` được (`409`). Quay về thì tạo hộ mới.

### PBI-07 — Tách hộ & Đổi chủ hộ (8 pts)

#### US-15 — Tách hộ khẩu
- **Câu chuyện:** Là `STAFF`, tôi muốn tách một số thành viên sang hộ mới khi gia đình có người lập hộ riêng, mà vẫn giữ lịch sử cư trú.
- **PBI / FR:** PBI-07 / FR-07, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 5 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `POST /api/households/:id/split` ✅ | **Màn hình:** `HouseholdDetailPage.jsx` (Modal tách hộ)
- **AC:**
  - Gửi `householdCode`, `apartmentId` của hộ mới, `residentIds`, `newHeadResidentId` (phải nằm trong `residentIds`) và `splitDate`.
  - Chủ hộ hiện tại nằm trong danh sách tách: trả `409`, cần đổi chủ hộ trước. Vì vậy hộ cũ không bao giờ bị tách hết.
  - Mỗi người được tách có bản ghi biến động `SPLIT`. Toàn bộ thao tác nằm trong một transaction.
  - Ai không được khai quan hệ với chủ hộ mới thì ghi là "Thành viên".
  - Hộ đã chuyển đi không tách được (`409`).

#### US-16 — Đổi chủ hộ
- **Câu chuyện:** Là `STAFF`, tôi muốn đổi chủ hộ khi chủ hộ cũ mất hoặc chuyển đi để hộ luôn có người đứng tên.
- **PBI / FR:** PBI-07 / FR-08, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `PATCH /api/households/:id/change-head` ✅ | **Màn hình:** `HouseholdDetailPage.jsx` (Modal đổi chủ hộ)
- **AC:**
  - Chủ hộ mới phải đang thuộc hộ và `isActive = true`, nếu không thì trả `409`.
  - Có thể khai lại quan hệ của các thành viên với chủ hộ mới. Ai không được khai thì ghi là "Thành viên".
  - Ghi bản ghi biến động `CHANGE_HEAD` trong cùng transaction.

### PBI-08 — Nhân khẩu & Lịch sử biến động (8 pts)

#### US-17 — Tra cứu nhân khẩu
- **Câu chuyện:** Là thành viên BQT, tôi muốn tìm nhân khẩu theo tên, CCCD hoặc số điện thoại để tra cứu nhanh.
- **PBI / FR:** PBI-08 / FR-09 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** cả 3
- **API:** `GET /api/residents` ✅ | **Màn hình:** `ResidentListPage.jsx`
- **AC:**
  - Lọc theo `householdId`, `residencyStatus`. Mặc định chỉ hiện người đang ở, gửi `isActive=false` để xem người đã chuyển đi.

#### US-18 — Thêm nhân khẩu vào hộ
- **Câu chuyện:** Là `STAFF`, tôi muốn thêm nhân khẩu khi có người chuyển đến hoặc mới sinh.
- **PBI / FR:** PBI-08 / FR-09, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `POST /api/residents` ✅ | **Màn hình:** `ResidentListPage.jsx`, `HouseholdDetailPage.jsx`
- **AC:**
  - Chọn loại biến động `MOVE_IN` hoặc `BIRTH`, tạo kèm bản ghi biến động tương ứng.
  - Không được khai quan hệ là "Chủ hộ" (`400`), muốn đổi chủ hộ thì dùng US-16.
  - Trùng `cccd`: trả `409`. Hộ không tồn tại hoặc đã chuyển đi: trả `400 INVALID_REFERENCE`.

#### US-19 — Sửa thông tin nhân khẩu
- **Câu chuyện:** Là `STAFF`, tôi muốn sửa thông tin nhân khẩu khi khai sai hoặc có thay đổi.
- **PBI / FR:** PBI-08 / FR-09 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `PATCH /api/residents/:id` ✅ | **Màn hình:** `ResidentListPage.jsx`
- **AC:**
  - Đổi quan hệ với chủ hộ thì ghi biến động `UPDATE_RELATIONSHIP`.
  - Người đã chuyển đi không sửa được nữa. Quan hệ của chủ hộ không sửa ở đây, cần đổi chủ hộ (US-16). Cả hai trường hợp trả `409`.
  - Trùng `cccd`: trả `409`.

#### US-20 — Ghi nhận nhân khẩu chuyển đi hoặc qua đời
- **Câu chuyện:** Là `STAFF`, tôi muốn ghi nhận nhân khẩu chuyển đi hoặc qua đời mà không xóa mất lịch sử.
- **PBI / FR:** PBI-08 / FR-09, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `DELETE /api/residents/:id` ✅ | **Màn hình:** `ResidentListPage.jsx` (ConfirmDialog)
- **AC:**
  - Chỉ xóa mềm: `isActive = false`, `residencyStatus = MOVED_OUT`, ghi biến động `MOVE_OUT` hoặc `DEATH` kèm ngày và ghi chú.
  - Người đang là chủ hộ: trả `409`, cần đổi chủ hộ trước.
  - Khai báo tạm trú/tạm vắng đang hiệu lực của người đó chuyển sang `EXPIRED`.

#### US-21 — Xem lịch sử biến động nhân khẩu
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem lịch sử chuyển đến, chuyển đi, tách hộ, đổi chủ hộ để đối chiếu khi cơ quan chức năng hỏi.
- **PBI / FR:** PBI-08 / FR-09 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** cả 3 (`ACCOUNTANT` chỉ xem)
- **API:** `GET /api/residents/history` ✅ | **Màn hình:** `ResidentHistoryPage.jsx`
- **AC:**
  - Lọc theo nhân khẩu, hộ, loại biến động và khoảng ngày. Sắp xếp mới nhất trước.
  - Mỗi dòng có người ghi nhận (`recordedBy`).

### PBI-09 — Tạm trú / Tạm vắng & Xuất dữ liệu cơ quan chức năng (5 pts)

#### US-22 — Khai báo tạm trú, tạm vắng
- **Câu chuyện:** Là `STAFF`, tôi muốn khai báo tạm trú cho người ở nhờ và tạm vắng cho người đi xa để báo cáo đúng với công an phường.
- **PBI / FR:** PBI-09 / FR-10, NFR-04 | **Ưu tiên:** Should Have | **Điểm:** 2 | **Vai trò:** xem: cả 3, khai báo: `ADMIN`, `STAFF`
- **API:** `GET /api/temporary-residences`, `POST /api/temporary-residences` ✅ | **Màn hình:** `TemporaryResidencePage.jsx`
- **AC:**
  - `ACCOUNTANT` xem được danh sách, gọi `POST` bị `403` và không thấy nút khai báo.
  - Loại `TEMPORARY_RESIDENCE` hoặc `TEMPORARY_ABSENCE`. Nếu có `endDate` thì không được trước `startDate`.
  - Mỗi người chỉ có một khai báo `ACTIVE` cùng lúc, nếu không thì trả `409`.
  - Trạng thái cư trú của nhân khẩu đổi theo, trong cùng transaction.

#### US-23 — Gia hạn, kết thúc hoặc hủy khai báo
- **Câu chuyện:** Là `STAFF`, tôi muốn gia hạn hoặc kết thúc khai báo khi người đó về hoặc đi hẳn.
- **PBI / FR:** PBI-09 / FR-10 | **Ưu tiên:** Should Have | **Điểm:** 1 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `PATCH /api/temporary-residences/:id` ✅ | **Màn hình:** `TemporaryResidencePage.jsx`
- **AC:**
  - Chuyển sang `EXPIRED` hoặc `CANCELLED`. Kết thúc tạm vắng thì nhân khẩu về `PERMANENT`.
  - Khai báo đã kết thúc không sửa được nữa (`409`).

#### US-24 — Xuất dữ liệu cư trú cho cơ quan chức năng
- **Câu chuyện:** Là `STAFF`, tôi muốn xuất danh sách hộ, nhân khẩu và tạm trú/tạm vắng ra file để nộp công an phường.
- **PBI / FR:** PBI-09 / FR-11 | **Ưu tiên:** Should Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `GET /api/residents/authority-export` ✅ | **Màn hình:** `AuthorityExportPage.jsx`
- **AC:**
  - `format=json` để xem trước trên màn hình, `xlsx` hoặc `csv` để tải file. File CSV có BOM UTF-8 để Excel hiển thị đúng tiếng Việt.
  - Lọc theo hộ và trạng thái cư trú.
  - `ACCOUNTANT` bị `403`.

---

## 5. Epic 3 — Khoản thu & Quỹ tự nguyện (`EP-03`)

> Contract Epic 3–5 là đợt 3. Khoản thu, Quỹ tự nguyện, Kỳ thu và Hóa đơn đã có code trên `main` (PR #15, #19), contract bám theo code đó. Thu phí đã có code trên `main` (PR #33, merge ngày 21/12), contract đợt 3 đã chỉnh theo code. Các AC dưới đây đã rà theo code đó.

### PBI-10 — Danh mục Khoản thu & Đơn giá (5 pts)

#### US-25 — Xem danh mục khoản thu
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem các khoản thu và đơn giá hiện hành để trả lời cư dân khi được hỏi.
- **PBI / FR:** PBI-10 / FR-12 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** cả 3 (`STAFF` chỉ xem)
- **API:** `GET /api/fee-types` ⬜ | **Màn hình:** `FeeTypeListPage.jsx`
- **AC:**
  - Lọc theo `category` (`MANDATORY`, `VOLUNTARY`, `PARKING`, `UTILITY`) và `isActive`.
  - Đơn giá hiển thị theo VND nguyên đồng, có dấu phân cách hàng nghìn.

#### US-26 — Thêm, sửa, ngừng áp dụng khoản thu
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn cấu hình khoản thu và đơn giá để kỳ thu tính đúng số tiền.
- **PBI / FR:** PBI-10 / FR-12 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST`, `PATCH`, `DELETE /api/fee-types` ⬜ | **Màn hình:** `FeeTypeListPage.jsx`
- **AC:**
  - Phí dịch vụ trong khung 2.500 – 16.500 đ/m²/tháng. Phí quản lý từ 7.000 đ/m²/tháng trở lên. Ngoài khung thì trả `400`.
  - Trùng `code`: trả `409`.
  - Đổi đơn giá không làm thay đổi hóa đơn đã phát hành, vì hóa đơn lưu sẵn đơn giá lúc phát hành.
  - `STAFF` bị `403`.

#### US-27 — Xem lịch sử thay đổi đơn giá
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xem đơn giá đã đổi từ bao nhiêu sang bao nhiêu và do ai đổi để giải trình khi cư dân thắc mắc.
- **PBI / FR:** PBI-10 / FR-12 | **Ưu tiên:** Should Have | **Điểm:** 1 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** chưa có, cần chốt (mục 10) ⬜ | **Màn hình:** `FeeRateHistoryPage.jsx`
- **AC:**
  - Mỗi lần đổi `unitPrice` có một bản ghi Audit Log gồm giá cũ, giá mới, người đổi và thời gian.
  - **Cần chốt:** `GET /api/audit-logs` chỉ mở cho `ADMIN`, kế toán gọi sẽ bị `403`. Cần một API lịch sử đơn giá theo từng khoản thu, chỉ trả các lần đổi giá, cho `ADMIN` và `ACCOUNTANT`. Nhật ký tổng hợp vẫn chỉ dành cho `ADMIN`.

### PBI-11 — Đợt đóng góp Quỹ tự nguyện (3 pts)

#### US-28 — Tạo đợt vận động quỹ
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn tạo đợt vận động quỹ (Quỹ vì người nghèo, Quỹ khuyến học...) để thu riêng, không gộp vào hóa đơn tháng.
- **PBI / FR:** PBI-11 / FR-13 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET`, `POST /api/voluntary-campaigns` ⬜ | **Màn hình:** `VoluntaryCampaignPage.jsx`
- **AC:**
  - Đợt quỹ là khoản thu có `category = VOLUNTARY`, `calculationMethod = VOLUNTARY`.
  - Bật hoặc tắt được việc tiếp nhận đóng góp.

#### US-29 — Theo dõi tiến độ quỹ
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xem mỗi quỹ đã nhận được bao nhiêu tiền để báo cáo trong họp cư dân.
- **PBI / FR:** PBI-11 / FR-13, FR-18 | **Ưu tiên:** Should Have | **Điểm:** 1 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/stats/voluntary` ⬜ | **Màn hình:** `VoluntaryCampaignPage.jsx`
- **AC:**
  - Hiển thị số hộ đã góp và tổng tiền theo từng quỹ, chỉ tính phiếu `COMPLETED`.

---

## 6. Epic 4 — Kỳ thu, Thu phí, Biên lai & Hủy phiếu (`EP-04`)

### PBI-12 — Tạo, phát hành & chốt sổ kỳ thu (8 pts)

#### US-30 — Tạo kỳ thu tháng
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn tạo kỳ thu cho từng tháng để bắt đầu thu phí.
- **PBI / FR:** PBI-12 / FR-14 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** xem: cả 3, tạo: `ADMIN`, `ACCOUNTANT`
- **API:** `GET`, `POST /api/billing-periods` ⬜ | **Màn hình:** `BillingPeriodListPage.jsx`
- **AC:**
  - Mỗi cặp `(year, month)` chỉ có một kỳ thu, trùng thì trả `409`.
  - `STAFF` xem được danh sách kỳ thu, gọi `POST` để tạo kỳ thu bị `403` và không thấy nút tạo.

#### US-31 — Phát hành hóa đơn cho các hộ
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn hệ thống tự tính và phát hành hóa đơn cho mọi hộ đang ở để không phải tính tay từng hộ.
- **PBI / FR:** PBI-12 / FR-14, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/billing-periods/:id/generate` ⬜ | **Màn hình:** `BillingPeriodDetailPage.jsx`
- **AC:**
  - Chỉ tạo hóa đơn cho hộ `ACTIVE`. Phí theo diện tích = diện tích × đơn giá.
  - Mỗi dòng hóa đơn lưu sẵn tên khoản thu và đơn giá tại thời điểm phát hành.
  - Mỗi hộ chỉ có một hóa đơn trong một kỳ. Phát hành lại không tạo hóa đơn trùng.
  - Tất cả nằm trong một transaction, lỗi giữa chừng thì không tạo hóa đơn nào.

#### US-32 — Xem hóa đơn
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem hóa đơn và từng dòng phí của một hộ để giải thích cho cư dân.
- **PBI / FR:** PBI-12 / FR-14 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** cả 3 (`STAFF` chỉ xem)
- **API:** `GET /api/invoices`, `GET /api/invoices/:id` ⬜ | **Màn hình:** `InvoiceDetailPage.jsx`
- **AC:**
  - Lọc theo kỳ, hộ, trạng thái `UNPAID` / `PARTIAL` / `PAID`.
  - Chi tiết có từng dòng phí, tổng tiền, số đã nộp và số còn nợ.

#### US-33 — Chốt sổ kỳ thu
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn chốt sổ khi hết kỳ để không ai sửa số liệu đã báo cáo.
- **PBI / FR:** PBI-12 / FR-14 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `PATCH /api/billing-periods/:id/close` ⬜ | **Màn hình:** `BillingPeriodDetailPage.jsx`
- **AC:**
  - Kỳ chuyển sang `CLOSED`. Kỳ đã chốt không phát hành thêm hóa đơn được (`409`). Chốt lại kỳ đã chốt cũng trả `409`.
  - Vẫn thu tiền và hủy phiếu được cho hóa đơn của kỳ đã chốt, để thu nợ tháng cũ (code PR #33 không chặn theo trạng thái kỳ).

### PBI-13 — Thu phí, chống trùng & biên lai (13 pts)

#### US-34 — Thu tiền hóa đơn, nộp đủ hoặc một phần
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn ghi nhận số tiền cư dân nộp, kể cả khi chỉ nộp một phần, để biết chính xác hộ còn nợ bao nhiêu.
- **PBI / FR:** PBI-13 / FR-15, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 5 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/payments` ⬜ | **Màn hình:** `PaymentCollectionPage.jsx`
- **AC:**
  - Gửi kèm `householdId`. Hóa đơn không thuộc hộ đó thì trả `400 INVOICE_HOUSEHOLD_MISMATCH`.
  - Không được nộp vượt số còn nợ của hóa đơn (`409 OVERPAYMENT`). Hóa đơn đã nộp đủ thì trả `409 INVOICE_ALREADY_PAID`.
  - Hóa đơn chuyển `UNPAID` → `PARTIAL` → `PAID` theo số tiền đã nộp.
  - Ghi phiếu thu và cập nhật hóa đơn trong cùng transaction, đồng thời ghi Audit Log.
  - Phiếu thu gắn với cả hóa đơn, không chia vào từng dòng phí. Số đã nộp là tổng các phiếu `COMPLETED` của hóa đơn.

#### US-35 — Không thu trùng khi bấm gửi hai lần
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn hệ thống không tạo hai phiếu thu khi tôi lỡ bấm gửi hai lần hoặc mạng chập chờn.
- **PBI / FR:** PBI-13 / FR-15, NFR-05 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/payments` (`Idempotency-Key`) ⬜ | **Màn hình:** `PaymentCollectionPage.jsx`
- **AC:**
  - Mỗi lần mở form thu, client sinh một `Idempotency-Key` mới (UUID), gửi ở header. Thiếu key thì trả `400 MISSING_IDEMPOTENCY_KEY`.
  - Gửi lại cùng key thì không tạo phiếu thứ hai. Database có ràng buộc duy nhất trên key này.
  - Cùng key, cùng hộ, cùng số tiền và cùng hóa đơn hoặc quỹ: trả lại phiếu đã ghi với `200` và `idempotentReplay: true`. Cùng key nhưng khác nội dung: trả `409 IDEMPOTENCY_KEY_CONFLICT`.
  - QA kiểm tra ca mất phản hồi: server đã ghi phiếu nhưng client không nhận được, client gửi lại cùng key thì vẫn chỉ có một phiếu và công nợ chỉ giảm một lần.

#### US-36 — Ghi nhận đóng góp quỹ tự nguyện
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn ghi nhận tiền hộ đóng góp vào quỹ, tách riêng khỏi hóa đơn tháng.
- **PBI / FR:** PBI-13 / FR-15 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/payments` (`feeTypeId`) ⬜ | **Màn hình:** `PaymentCollectionPage.jsx`
- **AC:**
  - Mỗi phiếu thu chỉ gắn với một trong hai: hóa đơn (`invoiceId`) hoặc quỹ tự nguyện (`feeTypeId`). Gửi cả hai hoặc không gửi cái nào thì trả `400`.
  - Quỹ đang tắt tiếp nhận thì trả `409 INACTIVE_FEE_TYPE`. Gửi `feeTypeId` của khoản không phải quỹ tự nguyện thì trả `400 INVALID_VOLUNTARY_FEE`.

#### US-37 — In biên lai
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn in biên lai ngay sau khi thu để đưa cho cư dân giữ.
- **PBI / FR:** PBI-13 / FR-15 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`, `STAFF` (xem và in lại)
- **API:** `GET /api/payments/:id/receipt` ⬜ | **Màn hình:** `ReceiptPrintPage.jsx`
- **AC:**
  - Biên lai có số phiếu, căn hộ, chủ hộ, kỳ thu, tổng tiền, người thu và thời gian. Chi tiết từng dòng phí chưa có trong API biên lai (mục 10, vấn đề 9).
  - Phiếu đã hủy in ra có dấu "ĐÃ HỦY".

#### US-38 — Xem lịch sử nộp tiền của hộ
- **Câu chuyện:** Là thành viên BQT, tôi muốn xem lịch sử nộp tiền của một hộ để trả lời khi cư dân hỏi đã nộp chưa.
- **PBI / FR:** PBI-13 / FR-15 | **Ưu tiên:** Must Have | **Điểm:** 1 | **Vai trò:** `ADMIN`, `ACCOUNTANT`, `STAFF` (chỉ xem)
- **API:** `GET /api/households/:id/payment-history`, `GET /api/payments` ⬜ | **Màn hình:** `PaymentHistoryPage.jsx`, tab lịch sử nộp phí trong `HouseholdDetailPage.jsx`
- **AC:**
  - Sắp xếp mới nhất trước. Phiếu đã hủy vẫn hiện nhưng được đánh dấu.

### PBI-14 — Hủy phiếu thu sai sót (5 pts)

#### US-39 — Hủy phiếu thu ghi nhầm
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn hủy phiếu thu ghi nhầm số tiền hoặc nhầm hộ để công nợ trở lại đúng.
- **PBI / FR:** PBI-14 / FR-16, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/payments/:id/void` ⬜ | **Màn hình:** `VoidPaymentPage.jsx`
- **AC:**
  - Bắt buộc nhập `voidReason` từ 3 đến 500 ký tự, nếu không thì trả `400`.
  - Chỉ hủy được phiếu `COMPLETED`. Phiếu đã hủy thì trả `409`.
  - Phiếu chuyển `VOIDED`, lưu `voidedAt`. Chỉ trừ đúng số tiền của phiếu bị hủy khỏi số đã nộp, rồi tính lại trạng thái hóa đơn, trong cùng transaction. Các phiếu khác của hóa đơn giữ nguyên.
  - Ví dụ: hóa đơn 100.000 đ, thu phiếu A 30.000 đ rồi phiếu B 20.000 đ. Hủy A thì còn B: đã nộp 20.000 đ, còn nợ 80.000 đ, trạng thái `PARTIAL`.
  - Ghi Audit Log.

#### US-40 — Xem danh sách phiếu đã hủy
- **Câu chuyện:** Là `ADMIN`, tôi muốn xem các phiếu đã hủy kèm lý do để kiểm tra có ai hủy phiếu bất thường không.
- **PBI / FR:** PBI-14 / FR-16 | **Ưu tiên:** Should Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/payments` (lọc `status = VOIDED`) ⬜ | **Màn hình:** `VoidPaymentPage.jsx`
- **AC:**
  - Mỗi dòng có số phiếu, số tiền, lý do hủy, người hủy và thời gian hủy.

---

## 7. Epic 5 — Dashboard, Công nợ & Báo cáo (`EP-05`)

### PBI-15 — Dashboard KPI & Biểu đồ (8 pts)

#### US-41 — Xem Dashboard tổng quan
- **Câu chuyện:** Là thành viên BQT, tôi muốn vừa đăng nhập là thấy các số liệu chính của tòa nhà để nắm tình hình trong vài giây.
- **PBI / FR:** PBI-15 / FR-17, NFR-06 | **Ưu tiên:** Must Have | **Điểm:** 5 | **Vai trò:** cả 3
- **API:** `GET /api/stats/dashboard` ⬜ | **Màn hình:** `DashboardPage.jsx`
- **AC:**
  - Có số căn hộ (trống / đang ở), số hộ `ACTIVE`, số nhân khẩu đang ở, tổng phải thu, đã thu, còn nợ, tỷ lệ hoàn thành kỳ thu gần nhất và tổng quỹ tự nguyện.
  - Tiền đã thu chỉ tính phiếu `COMPLETED`, không tính phiếu đã hủy.
  - Phản hồi dưới 500ms với dữ liệu mẫu.

#### US-42 — Xem biểu đồ theo kỳ thu và theo quỹ
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xem biểu đồ thu và nợ theo từng tháng và theo từng quỹ để báo cáo BQT.
- **PBI / FR:** PBI-15 / FR-18 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/stats/by-period`, `GET /api/stats/voluntary` ⬜ | **Màn hình:** `DashboardPage.jsx`
- **AC:**
  - Biểu đồ cột phải thu / đã thu / còn nợ theo tháng, lọc theo năm.
  - Biểu đồ phân bổ tiền theo từng quỹ tự nguyện.
  - `STAFF` không thấy phần này (`403`).

### PBI-16 — Tra cứu công nợ & Xuất báo cáo (8 pts)

#### US-43 — Tra cứu hộ còn nợ
- **Câu chuyện:** Là thành viên BQT, tôi muốn lọc danh sách hộ còn nợ theo kỳ và theo tầng để đi nhắc phí.
- **PBI / FR:** PBI-16 / FR-19 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** cả 3
- **API:** `GET /api/stats/debtors` ⬜ | **Màn hình:** `DebtLookupPage.jsx`
- **AC:**
  - Lọc theo `billingPeriodId`, `floor`, `status` (`UNPAID` / `PARTIAL`), tìm theo mã căn hộ hoặc tên chủ hộ, có phân trang.
  - Mỗi dòng có số tiền còn nợ.

#### US-44 — Xuất sổ thu phí tháng
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xuất sổ thu phí của một tháng ra Excel hoặc CSV để lưu trữ và nộp BQT.
- **PBI / FR:** PBI-16 / FR-20, NFR-06 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/reports/export/monthly` ⬜ | **Màn hình:** `ReportExportPage.jsx`
- **AC:**
  - Chọn kỳ thu và định dạng `.xlsx` hoặc `.csv`. File CSV có BOM UTF-8.
  - Xuất xong trong 3 giây với 500 hộ.

#### US-45 — Xuất sổ quỹ tự nguyện theo mẫu Hình 1-1
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xuất sổ quỹ tự nguyện đúng mẫu đang dùng để cư dân ký nhận như trước đây.
- **PBI / FR:** PBI-16 / FR-20 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/reports/export/voluntary` ⬜ | **Màn hình:** `ReportExportPage.jsx`
- **AC:**
  - Có các cột STT, Căn hộ / Chủ hộ, mỗi quỹ một cột, Tổng cộng và Ký nhận, giống mẫu Hình 1-1.
  - Số cột quỹ thay đổi theo số quỹ có trong năm được chọn.

---

## 8. Epic 6 — Gửi xe & Thu hộ Điện–Nước–Internet (`EP-06`, Sprint 2)

### PBI-17 — Phương tiện gửi xe (5 pts)

#### US-46 — Đăng ký và sửa phương tiện
- **Câu chuyện:** Là `STAFF`, tôi muốn đăng ký xe của từng hộ để tính phí gửi xe hằng tháng.
- **PBI / FR:** PBI-17 / FR-21 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `GET`, `POST`, `PATCH /api/vehicles` ✅ | **Màn hình:** `VehicleManagementPage.jsx`
- **AC:**
  - Loại xe `MOTORBIKE` hoặc `CAR`. Biển số được viết hoa và bỏ khoảng trắng trước khi lưu.
  - Trùng biển số với xe đang gửi thì trả `409 DUPLICATE_LICENSE_PLATE`. Hộ không còn `ACTIVE` thì trả `409 HOUSEHOLD_INACTIVE`.
  - Lọc theo hộ, loại xe, trạng thái, biển số. `ACCOUNTANT` được xem danh sách nhưng không được thêm, sửa.
  - Không sửa được xe đã ngừng gửi (`409 VEHICLE_ALREADY_UNREGISTERED`).

#### US-47 — Ngừng gửi xe
- **Câu chuyện:** Là `STAFF`, tôi muốn ghi nhận xe ngừng gửi mà vẫn giữ lịch sử để tính đúng phí các tháng trước.
- **PBI / FR:** PBI-17 / FR-21 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `STAFF`
- **API:** `DELETE /api/vehicles/:id` ✅ | **Màn hình:** `VehicleManagementPage.jsx`
- **AC:**
  - Chỉ xóa mềm: `isActive = false`, lưu `unregisteredAt` (bỏ trống thì lấy ngày hôm nay theo giờ Việt Nam).
  - `unregisteredAt` trước ngày đăng ký thì trả `400 INVALID_UNREGISTER_DATE`. Ngừng gửi lần hai thì trả `409 VEHICLE_ALREADY_UNREGISTERED`.

### PBI-18 — Phí gửi xe gộp kỳ thu (5 pts)

#### US-48 — Tính phí gửi xe vào kỳ thu
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn hệ thống tự cộng phí gửi xe vào hóa đơn tháng để cư dân nộp một lần.
- **PBI / FR:** PBI-18 / FR-22 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/billing-periods/:id/calculate-parking` ✅ | **Màn hình:** `BillingPeriodDetailPage.jsx`
- **AC:**
  - Đơn giá lấy từ khoản `PARKING_MOTORBIKE` và `PARKING_CAR` đang áp dụng. Chưa có khoản nào thì trả `400 NO_ACTIVE_PARKING_FEE_TYPES`.
  - Tính xe có gửi trong tháng của kỳ (tính cả xe ngừng gửi giữa tháng). Chọn `proRata` thì tính theo số ngày gửi.
  - Chạy lại không bị cộng trùng. Kỳ đã chốt thì trả `409 BILLING_PERIOD_CLOSED`.

#### US-49 — Xem bảng tổng hợp phí gửi xe
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xem mỗi hộ có bao nhiêu xe và phải nộp bao nhiêu tiền gửi xe trong kỳ.
- **PBI / FR:** PBI-18 / FR-22 | **Ưu tiên:** Should Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/vehicles`, `GET /api/stats/v2-summary` ✅ | **Màn hình:** `ParkingFeeSummaryPage.jsx`
- **AC:**
  - Mỗi dòng có số xe máy, số ô tô và tổng tiền gửi xe của hộ.

### PBI-19 — Nhập bảng kê Điện–Nước–Internet (13 pts)

#### US-50 — Tải file mẫu
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn tải file mẫu để điền số liệu điện, nước, internet đúng cột.
- **PBI / FR:** PBI-19 / FR-23 | **Ưu tiên:** Must Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/utilities/template` ✅ | **Màn hình:** `UtilityImportPage.jsx`
- **AC:**
  - File có các cột `apartmentCode`, `utilityType`, `oldIndex`, `newIndex`, `amount`.

#### US-51 — Tải lên và kiểm tra trước bảng kê
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xem trước các dòng bị lỗi trước khi nhập để không phát hành sai tiền cho cư dân.
- **PBI / FR:** PBI-19 / FR-23 | **Ưu tiên:** Must Have | **Điểm:** 8 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/utilities/import/preview` ✅ | **Màn hình:** `UtilityImportPage.jsx`
- **AC:**
  - Báo lỗi từng dòng khi: mã căn hộ không tồn tại, chỉ số mới nhỏ hơn chỉ số cũ, số tiền âm, trùng `(kỳ thu, căn hộ, loại dịch vụ)`.
  - Dòng lỗi được tô đỏ và ghi rõ lý do. Bước kiểm tra trước chưa lưu gì vào database.
  - Nhận file `.xlsx` hoặc `.csv` tối đa 5MB (lớn hơn trả `413 FILE_TOO_LARGE`). Không gửi dữ liệu thì trả `400 MISSING_IMPORT_DATA`.

#### US-52 — Xác nhận nhập bảng kê
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xác nhận nhập khi dữ liệu đã đúng để tiền điện, nước, internet được cộng vào hóa đơn.
- **PBI / FR:** PBI-19 / FR-23, NFR-04 | **Ưu tiên:** Must Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/utilities/import/commit` ✅ | **Màn hình:** `UtilityImportPage.jsx`
- **AC:**
  - Nút xác nhận chỉ bật khi không còn dòng lỗi.
  - Lưu bảng kê và cập nhật hóa đơn trong cùng transaction.
  - Còn dòng lỗi thì không lưu gì: trả `400 UTILITY_VALIDATION_FAILED`, hoặc `409 DUPLICATE_UTILITY_BILL` nếu có dòng đã nhập trong kỳ. Chọn bỏ qua dòng trùng thì chỉ nhập dòng mới.
  - Kỳ đã chốt thì trả `409 BILLING_PERIOD_CLOSED`.

### PBI-20 — Thu phí tổng hợp v2.0 (5 pts)

#### US-53 — Thu gộp mọi khoản trong một lần
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn thu phí chung cư, phí gửi xe, tiền thu hộ và quỹ tự nguyện trên cùng một màn hình để cư dân không phải nộp nhiều lần.
- **PBI / FR:** PBI-20 / FR-15, FR-22, FR-23 | **Ưu tiên:** Must Have | **Điểm:** 5 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `POST /api/payments` ✅ | **Màn hình:** `PaymentCollectionPage.jsx`, `InvoiceDetailPage.jsx`
- **AC:**
  - Các dòng phí được nhóm theo `MANDATORY`, `PARKING`, `UTILITY`.
  - Vẫn chống thu trùng (US-35), vẫn nộp một phần được, biên lai ghi rõ từng khoản.

### PBI-21 — Thống kê & đối soát thu hộ (5 pts)

#### US-54 — Thống kê thu hộ tách khỏi doanh thu BQT
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xem tiền thu hộ điện, nước, internet tách riêng khỏi doanh thu phí của BQT để không lẫn hai nguồn tiền.
- **PBI / FR:** PBI-21 / FR-24, FR-17 | **Ưu tiên:** Should Have | **Điểm:** 3 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/stats/v2-summary` ✅ | **Màn hình:** `UtilityReconciliationPage.jsx`, `DashboardPage.jsx`
- **AC:**
  - Tách riêng doanh thu gửi xe và tiền thu hộ theo `ELECTRICITY` / `WATER` / `INTERNET` và trạng thái `IMPORTED` / `BILLED` / `PAID`.

#### US-55 — Xuất bảng đối soát thu hộ
- **Câu chuyện:** Là `ACCOUNTANT`, tôi muốn xuất bảng đối soát thu hộ để gửi cho nhà cung cấp điện, nước, internet.
- **PBI / FR:** PBI-21 / FR-24 | **Ưu tiên:** Should Have | **Điểm:** 2 | **Vai trò:** `ADMIN`, `ACCOUNTANT`
- **API:** `GET /api/reports/export/utilities` ✅ | **Màn hình:** `UtilityReconciliationPage.jsx`
- **AC:**
  - Xuất `.xlsx` hoặc `.csv` theo căn hộ và kỳ thu.

---

## 9. Yêu cầu phi chức năng áp dụng cho mọi User Story

| NFR | Yêu cầu | Cách kiểm tra |
|---|---|---|
| NFR-01 | Mật khẩu băm `bcryptjs`, token trong cookie HttpOnly | Supertest kiểm tra cookie có `HttpOnly`, phản hồi không chứa `passwordHash` |
| NFR-02 | Tài khoản bị khóa bị chặn ngay, mọi API kiểm tra vai trò | Ma trận RBAC trong Test Plan: mỗi API × 3 vai trò + chưa đăng nhập |
| NFR-03 | `helmet`, CORS đúng domain, rate limit, validate bằng Zod | Supertest kiểm tra header bảo mật, `429` khi đăng nhập quá số lần |
| NFR-04 | Thao tác nhiều bảng nằm trong transaction | Integration Test cố tình làm lỗi giữa chừng, kiểm tra dữ liệu không bị ghi dở |
| NFR-05 | Không thu trùng nhờ `Idempotency-Key` | Gửi 2 request cùng key, kiểm tra chỉ có 1 phiếu thu |
| NFR-06 | API dưới 500ms, xuất báo cáo dưới 3 giây với 500 hộ | Đo thời gian trên dữ liệu seed |
| NFR-09 | Giao diện tiếng Việt, responsive Desktop / Tablet / Mobile | Manual Test Case trên 3 kích thước màn hình |

---

## 10. Vấn đề cần nhóm chốt

| # | Vấn đề | Ảnh hưởng | Người chốt | Trạng thái |
|---|---|---|---|---|
| 1 | Tiền nộp một phần được chia vào các dòng phí theo thứ tự nào | US-34, US-39 | TV1, TV3 | Đã rõ: schema chỉ gắn phiếu thu với cả hóa đơn (`Invoice.paidAmount`), không chia theo dòng phí |
| 2 | Gửi trùng `Idempotency-Key`: trả lại phiếu cũ hay trả `409` | US-35 | TV3 | Đã chốt theo code PR #33: cùng nội dung trả phiếu cũ, khác nội dung trả `409 IDEMPOTENCY_KEY_CONFLICT` |
| 3 | Kỳ đã chốt sổ có còn thu tiền nợ của kỳ đó không | US-33, US-34 | TV3 | Đã chốt theo code PR #33: vẫn thu và hủy phiếu được, chốt sổ chỉ chặn phát hành |
| 4 | SRS cho sửa căn hộ nhưng chưa có API sửa căn hộ | US-11 | TV2 | Chưa chốt. Nếu thêm `PATCH /api/apartments/:id` thì sửa cả SRS, Backlog và contract |
| 5 | Product Backlog PBI-01 ghi đăng nhập bằng tài khoản bị khóa trả `ACCOUNT_DISABLED`, còn contract và code trả `INVALID_CREDENTIALS`. `ARCHITECTURE.md` còn ghi `403 ACCOUNT_DISABLED` | US-01 | TV5 sửa Backlog, TV1 sửa `ARCHITECTURE.md` | TV5 đang sửa |
| 6 | Tổng số API: Backlog ghi 59, kế hoạch ghi 62, SRS đếm được 61 | Test Plan, PBI-22 | TV1 | Chưa chốt |
| 7 | Kế toán xem lịch sử đơn giá nhưng `GET /api/audit-logs` chỉ cho `ADMIN` | US-27 | TV1, TV3 | Chưa chốt. Đề xuất thêm API lịch sử đơn giá theo khoản thu cho `ADMIN`, `ACCOUNTANT` |
| 8 | `STAFF` có được xem kỳ thu và hóa đơn không: bảng phân quyền SRS không ghi, code trên `main` cho xem | US-30, US-32, US-38 | TV1, TV3 | Tài liệu đang theo code: `STAFF` chỉ xem, không tạo, phát hành, chốt sổ. Code PR #33 cũng cho `STAFF` xem danh sách phiếu thu, lịch sử nộp tiền của hộ (US-38) và biên lai (US-37), nhưng không thu tiền, không hủy phiếu |
| 9 | Biên lai có cần liệt kê từng dòng phí của hóa đơn không: API biên lai hiện chỉ trả tổng tiền và kỳ thu | US-37 | TV3, TV4 | Chưa chốt. Nếu cần thì TV3 thêm `invoice.items` vào API biên lai, TV6 cập nhật contract |

## 11. Truy vết User Story → PBI → FR

| PBI | FR | User Stories |
|---|---|---|
| PBI-01 | FR-01 | US-01, US-02, US-03 |
| PBI-02 | FR-02 | US-04, US-05 |
| PBI-03 | FR-03 | US-06, US-07, US-08 |
| PBI-04 | FR-04 | US-09 |
| PBI-05 | FR-05 | US-10, US-11 |
| PBI-06 | FR-06 | US-12, US-13, US-14 |
| PBI-07 | FR-07, FR-08 | US-15, US-16 |
| PBI-08 | FR-09 | US-17, US-18, US-19, US-20, US-21 |
| PBI-09 | FR-10, FR-11 | US-22, US-23, US-24 |
| PBI-10 | FR-12 | US-25, US-26, US-27 |
| PBI-11 | FR-13 | US-28, US-29 |
| PBI-12 | FR-14 | US-30, US-31, US-32, US-33 |
| PBI-13 | FR-15 | US-34, US-35, US-36, US-37, US-38 |
| PBI-14 | FR-16 | US-39, US-40 |
| PBI-15 | FR-17, FR-18 | US-41, US-42 |
| PBI-16 | FR-19, FR-20 | US-43, US-44, US-45 |
| PBI-17 | FR-21 | US-46, US-47 |
| PBI-18 | FR-22 | US-48, US-49 |
| PBI-19 | FR-23 | US-50, US-51, US-52 |
| PBI-20 | FR-15, FR-22, FR-23 | US-53 |
| PBI-21 | FR-24 | US-54, US-55 |

Ma trận truy vết đầy đủ (User Story → API → Test Case → kết quả) sẽ nằm trong Traceability Matrix khi có Test Plan.
