# KẾ HOẠCH PHÂN CÔNG CÔNG VIỆC DỰ ÁN IT3180 – CHUNG CƯ BLUEMOON
**Cơ cấu nhóm 6 thành viên: Tách cứng chuyên môn (3 Backend – 2 Frontend – 1 QA Automation/PM)**

- **Công nghệ lựa chọn:**
  - **Frontend:** React + JavaScript (`.jsx`) + Vite + Tailwind CSS (Deploy: Vercel)
  - **Backend:** Node.js + Express + TypeScript + Prisma ORM (Deploy: Render / Railway)
  - **Database:** PostgreSQL (Supabase)
  - **Bảo mật & Vận hành:** JWT/HttpOnly Cookie, phân quyền RBAC (`ADMIN`, `ACCOUNTANT`, `STAFF`), `helmet`, `express-rate-limit`, `cors`, GitHub Actions CI
  - **Kiểm thử:** Jest (Unit Test BE), Jest + Supertest (Integration Test & E2E BE), Vitest + React Testing Library (UI Test FE), Kiểm thử thủ công
- **Phạm vi thực hiện chuẩn:** **8 tuần chia 2 Sprint** — **Sprint 1 (Tuần 1–4):** hoàn thiện 100% **v1.0**; **Sprint 2 (Tuần 5–8):** hoàn thiện 100% **v2.0** (Phí gửi xe 70.000đ/xe máy & 1.200.000đ/ô tô + Thu hộ Điện–Nước–Internet), Bảo mật & Nghiệm thu. *(Xem **Phụ lục A** ở cuối báo cáo nếu nhóm chỉ chọn làm v1.0).*
- **Nguyên tắc ranh giới code tuyệt đối (Không đá chéo sân):**
  - **TV1, TV2, TV3 (100% Backend):** Chỉ code trong `backend/src/` và `backend/tests/unit/`. **Tuyệt đối không** sửa file React/Frontend.
  - **TV4, TV5 (100% Frontend):** Chỉ code trong `frontend/src/`. **Tuyệt đối không** sửa file Express/Prisma.
  - **TV6 (100% QA Automation & PM):** **Không** sửa code nghiệp vụ FE/BE; chịu trách nhiệm sở hữu **API Contract (`openapi.yaml` + Postman) & Mock JSON/MSW** (Tuần 1–2), code **Integration Test tự động (Jest + Supertest)** phủ toàn bộ API của TV1–TV3 + **E2E Test**, quản lý Test Data sạch và hồ sơ kiểm thử/PM.

---

## 0. TỔNG QUAN & ĐẶC TẢ CHI TIẾT DỰ ÁN

### 0.1. Bối cảnh thực tế & Bài toán cần giải quyết

- **Thông tin đối tượng quản lý:**
  - **Tên công trình:** Chung cư **BlueMoon**, tọa lạc tại **ngã tư Văn Phú**.
  - **Tiến độ xây dựng:** Khởi công năm **2021** và hoàn thành bàn giao năm **2023**.
  - **Quy mô hạ tầng:** Xây dựng trên diện tích mặt bằng **450m²**, cao **30 tầng** bao gồm: **1 tầng kiot (tầng 1)**, **4 tầng đế**, **24 tầng nhà ở** và **1 tầng penthouse**.
- **Hiện trạng & Bất cập:**
  - Công tác quản lý vận hành và thu phí định kỳ tại chung cư do **Ban quản trị (BQT) chung cư** (do cư dân sinh sống tại đây bầu ra) trực tiếp thực hiện.
  - Hiện nay BQT vẫn quản lý chủ yếu theo phương thức thủ công, kết hợp các file Excel rời rạc và sổ ghi chép giấy (tiêu biểu như mẫu *Danh sách các hộ góp quỹ tự nguyện* của Khu dân cư 2 – Phường Khương Đình: kê khai từng cột quỹ và ký nhận tay).
  - Phương thức này gây ra nhiều bất cập nghiêm trọng: tốn nhiều thời gian lập bảng kê thu phí hàng tháng, dễ sai sót hoặc nhầm lẫn công nợ giữa các hộ, rất khó tra cứu lịch sử đóng góp theo từng đợt/từng hộ, và gặp nhiều trở ngại khi cần tổng hợp nhanh thông tin hộ khẩu, nhân khẩu, biến động cư trú, tạm trú/tạm vắng để cung cấp cho cơ quan chức năng.
- **Mục tiêu dự án:**
  - Xây dựng một hệ thống phần mềm web quản lý tập trung, hiện đại và bảo mật nhằm **số hóa toàn bộ quy trình nghiệp vụ** của BQT chung cư BlueMoon: từ quản lý hồ sơ cư dân – hộ khẩu – phương tiện, cấu hình định mức và phát hành kỳ thu tự động, ghi nhận thu phí – in biên lai chống trùng lặp, đến thống kê báo cáo trực quan, xuất sổ Excel đúng biểu mẫu thực tế và lưu vết kiểm toán (Audit Log) minh bạch.

---

### 0.2. Đối tượng sử dụng & Phân quyền hệ thống (Actors & RBAC)

Hệ thống phục vụ nội bộ **Ban quản trị chung cư BlueMoon**. Mọi chức năng nghiệp vụ đều yêu cầu **đăng nhập thành công** bằng tài khoản đã được cấp phát (hỗ trợ tự cập nhật thông tin cá nhân và đổi mật khẩu) và kiểm soát truy cập chặt chẽ theo mô hình **RBAC gồm 3 vai trò**:

| Vai trò (Role) | Đối tượng thực tế | Phạm vi quyền hạn chính |
|---|---|---|
| **`ADMIN`** | **Trưởng BQT / Quản trị viên hệ thống** | Cấp phát mới, phân quyền, khóa/mở khóa tài khoản thành viên BQT; tra cứu nhật ký kiểm toán hệ thống (`AuditLog`); toàn quyền giám sát dữ liệu cư dân, tài chính, kỳ thu, hóa đơn, phiếu hủy và xuất mọi loại báo cáo. |
| **`ACCOUNTANT`** | **Kế toán / Thủ quỹ BQT** | Quản lý danh mục khoản thu & lịch sử định mức đơn giá; phát hành và chốt sổ kỳ thu tháng; tạo các đợt đóng góp quỹ tự nguyện; trực tiếp ghi nhận thu phí, in biên lai, thực hiện hủy phiếu thu sai sót (bắt buộc ghi lý do & lưu vết); import & đối soát bảng kê thu hộ Điện–Nước–Internet; xem thống kê và xuất báo cáo tài chính Excel/CSV. |
| **`STAFF`** | **Cán bộ quản lý cư dân / Hành chính** | Quản lý danh sách căn hộ, hộ khẩu (thêm/sửa/tách hộ/đổi chủ hộ), nhân khẩu và lịch sử biến động nhân khẩu; quản lý đăng ký/gia hạn/kết thúc tạm trú – tạm vắng; quản lý danh sách phương tiện gửi xe của từng hộ; tra cứu thông tin cư trú và trích xuất gói dữ liệu cung cấp cho cơ quan chức năng. |

---

### 0.3. Mô tả chi tiết 6 phân hệ chức năng & Quy tắc nghiệp vụ (v1.0 & v2.0)

1. **Phân hệ 1 — Xác thực, Tài khoản & Kiểm toán hệ thống:**
   - Đăng nhập/đăng xuất an toàn bằng tài khoản được cấp, tự động làm mới phiên làm việc; quản lý hồ sơ cá nhân và đổi mật khẩu định kỳ.
   - Chức năng cấp tài khoản mới, phân vai trò RBAC và khóa/mở khóa tài khoản dành riêng cho `ADMIN`.
   - Tự động ghi nhận nhật ký kiểm toán (`AuditLog`) cho mọi thao tác nhạy cảm: cấp/khóa tài khoản, biến động nhân khẩu/tách hộ, phát hành kỳ thu, ghi nhận thu tiền và hủy phiếu thu.
2. **Phân hệ 2 — Quản lý Căn hộ, Hộ khẩu & Nhân khẩu:**
   - Quản lý danh mục căn hộ (số căn hộ, tầng, diện tích m², trạng thái sử dụng) và hồ sơ hộ gia đình (mã hộ khẩu, chủ hộ, danh sách thành viên).
   - Hỗ trợ đầy đủ nghiệp vụ **tách hộ**, **đổi chủ hộ** và tự động lưu **lịch sử biến động nhân khẩu** (chuyển đến, chuyển đi, khai sinh, khai tử, thay đổi quan hệ với chủ hộ).
   - Quản lý khai báo **tạm trú / tạm vắng** (thời hạn, địa chỉ, lý do, trạng thái hiệu lực) và chức năng xuất gói dữ liệu hộ khẩu/nhân khẩu/tạm trú–tạm vắng theo yêu cầu của cơ quan chức năng.
3. **Phân hệ 3 — Quản lý Khoản thu & Định mức đơn giá:**
   - **Phí dịch vụ chung cư (bắt buộc hàng tháng):** Chi trả cho công tác vệ sinh, bảo dưỡng khu vực chung, cảnh quan sân vườn, thu gom rác thải, an ninh... Tính theo diện tích căn hộ sở hữu với mức đơn giá từ **2.500 – 16.500 đồng/m²/tháng**.
   - **Phí quản lý chung cư (bắt buộc hàng tháng):** Phục vụ toàn bộ hoạt động quản lý và vận hành tòa nhà. Với chung cư BlueMoon, đơn giá tính theo diện tích căn hộ ở mức từ **7.000 đồng/m²/tháng**.
   - **Các khoản đóng góp tự nguyện (thu theo từng đợt, không bắt buộc):** Do BQT phối hợp với chính quyền địa phương và tổ dân phố phát động theo tinh thần tự nguyện (ví dụ: *Quỹ vì người nghèo, Quỹ vì biển đảo Việt Nam, Quỹ lễ Đình Gừng, Quỹ tổ dân phố, Quỹ vì trẻ thơ, Quỹ nhân đạo – từ thiện, Quỹ tình nghĩa, Quỹ khuyến học, Quỹ người cao tuổi...*).
   - Hỗ trợ lưu lịch sử điều chỉnh đơn giá theo ngày hiệu lực (`FeeRate`) để không làm sai lệch hóa đơn của các kỳ thu đã chốt trong quá khứ.
4. **Phân hệ 4 — Lập Kỳ thu, Thu phí & Biên lai:**
   - Tự động tính toán và phát hành bảng kê các khoản phải đóng hàng tháng cho từng hộ gia đình đang cư trú (áp dụng đơn giá hiện hành nhân diện tích căn hộ; chống phát hành trùng kỳ).
   - Ghi nhận giao dịch thu phí (áp dụng cho cả phí bắt buộc, quỹ tự nguyện và các khoản v2.0): hỗ trợ **nộp đủ** hoặc **nộp một phần**, chọn phương thức thanh toán (Tiền mặt / Chuyển khoản), chống gửi trùng lặp giao dịch bằng **`Idempotency-Key`** kết hợp giao dịch cơ sở dữ liệu (`Database Transaction`).
   - Tự động cập nhật trạng thái hóa đơn (`UNPAID` → `PARTIAL` → `PAID`), hỗ trợ xem & in biên lai thu tiền, cho phép **hủy phiếu thu** khi có sai sót (bắt buộc nhập lý do, hoàn trả trạng thái công nợ và ghi Audit Log) và tra cứu toàn bộ lịch sử nộp phí theo từng hộ.
5. **Phân hệ 5 — Tra cứu, Thống kê & Báo cáo:**
   - **Dashboard tổng quan:** Hiển thị trực quan các chỉ số KPI (tổng phải thu, tổng đã thu, tổng công nợ tồn, tỷ lệ hoàn thành kỳ thu), biểu đồ cột/tròn so sánh tình hình thu chi theo tháng và tổng hợp theo từng quỹ đóng góp tự nguyện.
   - **Tra cứu công nợ đa tiêu chí:** Lọc nhanh danh sách hộ đã đóng, đóng thiếu hoặc chưa đóng theo kỳ thu, khoản thu, tầng và tên chủ hộ.
   - **Xuất báo cáo Excel/CSV:** Xuất bảng kê thu phí hàng tháng, xuất **sổ danh sách các hộ góp quỹ tự nguyện** bám sát biểu mẫu thực tế (Hình 1-1) và báo cáo đối soát thu hộ.
6. **Phân hệ 6 — Mở rộng v2.0 (Quản lý Phương tiện & Thu hộ Dịch vụ):**
   - **Phí gửi xe hàng tháng:** Quản lý danh sách phương tiện (biển số, loại xe, ngày đăng ký/ngừng gửi) gắn với từng hộ gia đình; tự động tính gộp vào kỳ thu hàng tháng với đơn giá mặc định **70.000 đồng/xe máy/tháng** và **1.200.000 đồng/ô tô/tháng**.
   - **Thu hộ Điện – Nước – Internet:** Hỗ trợ tải file mẫu và import bảng kê cước hàng tháng nhận từ các công ty cung cấp dịch vụ (có bước **preview & kiểm tra lỗi từng dòng** trước khi chốt), tự động phát hành khoản thu hộ vào công nợ hộ gia đình và thống kê đối soát riêng phần thu hộ tách bạch với doanh thu vận hành của BQT.

---

### 0.4. 4 Luồng nghiệp vụ cốt lõi (Core Business Flows)

Toàn bộ hoạt động của hệ thống xoay quanh 4 luồng nghiệp vụ chính xuyên suốt từ đầu đến cuối:

1. **Luồng 1 — Đăng ký & Quản lý tài khoản BQT:**
   `ADMIN` đăng nhập → Cấp tài khoản mới và gán vai trò RBAC (`ACCOUNTANT`/`STAFF`) → Hệ thống ghi `AuditLog` → Thành viên BQT đăng nhập bằng tài khoản được cấp → Cập nhật hồ sơ cá nhân / Đổi mật khẩu → Khi nhân sự nghỉ việc, `ADMIN` vô hiệu hóa tài khoản và thu hồi phiên truy cập.
2. **Luồng 2 — Thiết lập đơn giá & Tạo khoản thu / Kỳ thu:**
   `ACCOUNTANT` cấu hình danh mục khoản thu và đơn giá có hiệu lực (phí dịch vụ, phí quản lý theo m², phí gửi xe v2.0) hoặc khởi tạo đợt quỹ tự nguyện → Tạo kỳ thu tháng → Hệ thống tự động duyệt toàn bộ hộ đang cư trú, áp dụng `Strategy` tính phí theo diện tích & số lượng phương tiện (cùng bảng kê thu hộ Điện–Nước–Internet sau khi import ở v2.0) → Phát hành danh sách hóa đơn (`UNPAID`) cho từng hộ.
3. **Luồng 3 — Thu phí, Cập nhật công nợ & Xuất biên lai:**
   Cư dân đến nộp tiền → `ACCOUNTANT` tra cứu hộ/căn hộ, chọn các khoản nợ bắt buộc/gửi xe/thu hộ hoặc nhập số tiền đóng góp tự nguyện → Xác nhận thu tiền kèm `Idempotency-Key` trong `Transaction` → `DomainEventBus` kích hoạt `InvoiceStatusObserver` (cập nhật `PARTIAL`/`PAID`) và `AuditLogObserver` (lưu vết giao dịch) → In biên lai giao cư dân *(nếu ghi nhầm, thực hiện Hủy phiếu có lý do để hoàn nguyên công nợ)*.
4. **Luồng 4 — Tra cứu, Thống kê & Xuất báo cáo:**
   BQT truy cập Dashboard theo dõi KPI và tỷ lệ hoàn thành thu phí → Lọc danh sách hộ còn nợ / đã đóng theo từng khoản thu hoặc quỹ tự nguyện → Chọn loại biểu mẫu và định dạng (`.xlsx` / `.csv`) → Hệ thống dùng `IReportExportStrategy` kết xuất báo cáo thu phí tháng, sổ quỹ tự nguyện chuẩn mẫu thực tế hoặc gói dữ liệu nhân khẩu cung cấp cho cơ quan chức năng.

---

### 0.5. Kiến trúc công nghệ, Yêu cầu phi chức năng & Tổng quan sản phẩm bàn giao

- **Kiến trúc phân tầng hiện đại (Client–Server RESTful):**
  - **Tầng Trình bày (Frontend — Vercel):** SPA xây dựng bằng **React + JavaScript (`.jsx`) + Vite + Tailwind CSS**, tổ chức theo mô hình MVC phía Client (`Pages/Components` ↔ `Hooks/Context` ↔ `API Services`), bảo vệ route theo RBAC và tự động làm mới phiên qua Axios Interceptor.
  - **Tầng Xử lý nghiệp vụ (Backend — Render/Railway):** REST API xây dựng bằng **Node.js + Express + TypeScript + Prisma ORM**, phân tách chặt chẽ 4 lớp (`Routes` → `Controllers` → `Services` → `Repositories`) giúp dễ bảo trì và cô lập hoàn toàn khi viết Unit Test.
  - **Tầng Lưu trữ (Database — Supabase):** Hệ quản trị **PostgreSQL** chuẩn hóa với 16 bảng quản lý qua Prisma Migrations và kịch bản `seed.ts` không chứa dữ liệu cá nhân thật.
- **Yêu cầu phi chức năng (NFR) & Chuẩn thiết kế bắt buộc:**
  - **Bảo mật:** Xác thực JWT lưu trong HttpOnly Secure Cookie, phân quyền RBAC trên cả API lẫn UI, chống tấn công phổ biến bằng `helmet`, `cors` (whitelist domain), `express-rate-limit` (chống brute-force đăng nhập) và validate đầu vào nghiêm ngặt bằng `Zod`.
  - **Toàn vẹn dữ liệu tài chính:** Mọi thao tác thu tiền, tách hộ, phát hành kỳ thu và hủy phiếu đều bọc trong **Database Transaction** (`prisma.$transaction`) kết hợp `Idempotency-Key` để đảm bảo tính nguyên tử (ACID) và chống ghi trùng.
  - **Áp dụng thực tế 5 Design Patterns:** **Singleton** (`PrismaService`, `DomainEventBus`), **MVC Architecture**, **Repository**, **Strategy** (4 chiến lược tính phí & 2 chiến lược xuất báo cáo) và **Observer** (`AuditLogObserver`, `InvoiceStatusObserver`, `NotificationObserver`).
- **Tổng quan 4 nhóm hạng mục bàn giao đồ án:**
  1. **Mã nguồn & Sản phẩm chạy thực tế:** Repository sạch có GitHub Actions CI xanh 100%, link triển khai live (Frontend Vercel + Backend Render + DB Supabase), hướng dẫn cài đặt (`Deployment Guide`) và bộ tài khoản mẫu theo 3 vai trò.
  2. **Bộ tài liệu Phân tích – Thiết kế & 6 loại UML:** Product Vision/SRS, Product Backlog, 2 Sprint Backlogs, User Stories, Wireframe/Prototype, Traceability Matrix, Database ERD, tài liệu 5 Design Patterns và đầy đủ 6 loại sơ đồ UML (Use Case, Activity, Class, Sequence, Component, Deployment).
  3. **Hệ thống Kiểm thử & Báo cáo chất lượng:** Test Plan, Test Data, bộ Unit Test BE (Jest), UI Test FE (Vitest), Integration Test (Jest + Supertest), kịch bản E2E, Manual Test Cases và 4 báo cáo kiểm thử (Execution, Bug, Evidence, Regression).
  4. **Trình bày & Nghiệm thu:** Slide thuyết trình bảo vệ đồ án, Video demo thao tác thực tế trên môi trường live (7–10 phút) và bảng tổng hợp đóng góp định lượng minh bạch của 6 thành viên.

---

## 1. Bảng phân bổ vai trò & tỷ trọng công sức (6-Member Role Matrix)

Mỗi thành viên gánh **16% – 17% tổng công sức** dự án, kết hợp cân đối giữa **Code chuyên môn + Test tự động + Tài liệu/UML + Review/Vận hành**.

| Thành viên | Vai trò chuyên môn | Mảng Code (Ranh giới cứng) | Phạm vi chức năng chính | Tài liệu, UML & Vận hành phụ trách | Cơ chế Review PR | Tỷ trọng Effort (Code / Test / Docs-UML / Review-Ops) |
|---|---|---|---|---|---|---|
| **TV1** | **BE Lead** (Platform & Security) | **100% Backend** (Express + TS + Prisma + Jest Unit) | Khung BE, chuẩn hóa Error/Response, JWT/Cookie, RBAC, Helmet/Rate-limit/CORS, Observer EventBus (Audit Log), API Auth/Đổi MK/Tài khoản BQT/Audit Log | GitHub Actions CI, Deploy BE (Render) + DB (Supabase), `ARCHITECTURE.md`, **Component Diagram**, **Deployment Diagram**, Deployment Guide | **Review chính cho TV2 & TV3**; TV2 review chéo cho TV1 | **17%** (45% / 15% / 15% / 25%) |
| **TV2** | **BE Dev 2** (DB, Cư dân & Thống kê) | **100% Backend** (Prisma + Express + TS + Jest Unit) | Thiết kế `schema.prisma` tổng (16 bảng), Migrations, `seed.ts`; API Căn hộ/Hộ khẩu/Nhân khẩu/Biến động/Tạm trú-Tạm vắng (v1), Phương tiện gửi xe (v2); API Thống kê, Dashboard KPI & Xuất Excel/CSV | **Database ERD** (v1 & v2), **Product Vision (BRD/SRS)**, dữ liệu nền `seed.ts` | TV1 review PR; review chéo Schema/Query cho TV3 | **17%** (55% / 20% / 15% / 10%) |
| **TV3** | **BE Dev 3** (Lõi Tài chính & Thu phí) | **100% Backend** (Express + TS + Prisma + Jest Unit) | API Danh mục khoản thu (bắt buộc/tự nguyện), Đơn giá, Phát hành kỳ thu, Thu phí (Transaction/Idempotency), Strategy tính phí (m²/tự nguyện/xe/thu hộ), `InvoiceStatusObserver`, Hủy phiếu & Lịch sử nộp (v1) + Phí gửi xe & Import Điện–Nước–Internet (v2) | **Class Diagram** (đủ 5 Design Patterns), **Sequence Diagram**, `DESIGN_PATTERNS.md` | TV1 review PR; review chéo công thức/số liệu cho TV2 | **17%** (55% / 25% / 15% / 5%) |
| **TV4** | **FE Lead** (Platform, Auth & Tài chính UI) | **100% Frontend** (React + Vite + Tailwind + Vitest) | Khung FE + Router/RBAC Guard + Axios Interceptor, Shared UI Kit (Table, Modal, Form, Sidebar, Toast); UI Đăng nhập, Hồ sơ/Đổi MK, Quản lý TK BQT, Audit Log, Khoản thu, Đơn giá, Kỳ thu, Đợt tự nguyện, Thu phí & Biên lai (14 màn) | Deploy **Vercel**, **Wireframe / Prototype**, **Use Case Diagram**, chủ trì **Slide thuyết trình** | **Review chính cho TV5**; TV5 review chéo UI cho TV4 | **17%** (50% / 15% / 20% / 15%) |
| **TV5** | **FE Dev 2** (Cư dân, Thống kê & v2 UI) | **100% Frontend** (React + Vite + Tailwind + Vitest) | UI Căn hộ/Hộ khẩu/Tách hộ, Nhân khẩu/Biến động, Tạm trú-Tạm vắng, Dashboard KPI & Biểu đồ, Tra cứu công nợ, Xuất Excel/Cơ quan chức năng (v1); UI Phương tiện/Phí gửi xe & Import/Đối soát Điện–Nước–Internet (v2) (14 màn); Responsive toàn app | **Activity Diagram**, **Product Backlog** (v1 & v2), hỗ trợ **Slide thuyết trình** | TV4 review PR; review chéo UX/Responsive cho TV4 | **16%** (55% / 20% / 15% / 10%) |
| **TV6** | **QA Automation & PM** | **100% QA Automation & Contract** (OpenAPI + Mock JSON + Jest/Supertest IT + E2E) | Không sửa code nghiệp vụ FE/BE. Viết **API Contract (Swagger/Postman) + Mock JSON/MSW** (Tuần 1–2); Code **Integration Test tự động (Supertest)** phủ 100% API của TV1–TV3 + **E2E Test** (Tuần 3–7); Quản lý Test Data | **Sprint Backlogs** (S1 & S2), **User Stories**, **Traceability Matrix**, **Test Plan**, **Test Cases manual**, 4 **Báo cáo kiểm thử**, quay & dựng **Video Demo** | TV1 review PR Test IT; TV4 review Mock JSON/Contract | **16%** (40% / 30% / 20% / 10%) |

---

## 2. Chi tiết công việc từng thành viên, Critical Path & Kế hoạch 2 Sprint (8 tuần)

### 2.1. Đường găng (Critical Path) & Thứ tự phụ thuộc để 6 người chạy song song

```text
[Tuần 1: Ngày 1–3] Chốt nghiệp vụ & Schema
  TV2: Product Vision/SRS + ERD v1 + schema.prisma v1
  TV5: Product Backlog (v1 & v2)       │ TV6: User Stories + Sprint 1 Backlog
  TV4: Wireframe màn hình cốt lõi v1   │ TV1: Khung BE Express+TS + CI
                                       ▼
[Tuần 1: Ngày 4–6] ĐÓNG BĂNG CONTRACT (Mốc bắt buộc trước khi tách nhánh tính năng)
  1. TV2 merge `schema.prisma` v1 + `seed.ts` (TV1 & TV3 approve)
  2. TV6 chủ trì chốt `docs/api/openapi.yaml` + Postman Collection (cả 3 BE & 2 FE cùng ký nhận)
  3. TV6 sinh bộ `Mock JSON / MSW handlers` từ OpenAPI và bàn giao cho TV4, TV5
  4. TV4 dựng xong Khung FE React + Shared UI Kit + MSW toggle (`VITE_USE_MOCK=true`)
                                       │
         ┌─────────────────────────────┼─────────────────────────────┐
         ▼ (Song song từ Tuần 2)       ▼                             ▼
[3 BE: TV1, TV2, TV3]           [2 FE: TV4, TV5]              [QA: TV6]
Code theo đúng openapi.yaml     Code UI theo Mock JSON của    Code khung Jest+Supertest IT
+ viết Jest Unit Test           TV6 + viết Vitest; bật nối    & Test Data; chạy IT ngay khi
                                API thật ngay khi BE merge    từng nhóm API của BE merge
```

> **Cơ chế chống ngồi chờ:**
> - **FE không chờ BE:** Từ ngày đầu Tuần 2, TV4 & TV5 chạy app trên Mock JSON/MSW của TV6 sinh theo đúng `openapi.yaml`. Khi TV1/TV2/TV3 merge xong module nào lên `main`, FE chỉ cần tắt mock cho module đó là ghép khớp ngay.
> - **QA không chờ cuối kỳ:** Ngay khi TV1/TV2/TV3 merge từng nhóm API ở Tuần 2–3, TV6 chạy ngay bộ **Integration Test (Supertest)** để bắt lỗi hợp đồng (contract mismatch) và lỗi phân quyền RBAC lập tức.

---

### 2.2. Danh sách đầu mục chi tiết từng thành viên (TV1 → TV6)

#### TV1 — BE Lead (Platform & Security | 100% Backend)
- **Hạ tầng & Bảo mật lõi:**
  - Khởi tạo cấu trúc `backend/` (`routes/`, `controllers/`, `services/`, `repositories/`, `middlewares/`, `patterns/`, `events/`, `lib/`), cấu hình ESLint, Prettier, TypeScript strict, Global Error Handler và chuẩn Response `{ success, data, meta, error }`.
  - Cài đặt **`PrismaService` (Singleton)** tại `backend/src/lib/prisma.ts`.
  - Cài đặt bảo mật: `helmet`, `cors` (whitelist domain Vercel), `express-rate-limit` (chống brute-force đăng nhập), JWT + Refresh Token trong **HttpOnly Secure Cookie**, Middleware RBAC (`requireRole('ADMIN' | 'ACCOUNTANT' | 'STAFF')`), Zod validation middleware.
  - Cài đặt **`DomainEventBus` (Singleton + Observer Subject)** và **`AuditLogObserver`**, **`NotificationObserver`**.
- **API phụ trách (~12 endpoints):**
  - Auth (5): `POST /api/auth/login`, `POST /api/auth/logout`, `POST /api/auth/refresh`, `GET /api/auth/me`, `PATCH /api/auth/change-password`.
  - Tài khoản BQT & Hồ sơ (5): `PATCH /api/users/profile`, `GET /api/users`, `POST /api/users`, `PATCH /api/users/:id/role`, `PATCH /api/users/:id/status`.
  - Audit & Thông báo (2): `GET /api/audit-logs`, `GET /api/notifications`.
- **Test tự động:** 12–15 file **Jest Unit Test** (`backend/tests/unit/auth/`, `users/`, `middlewares/`, `events/`) — tối thiểu 45 test cases.
- **Vận hành, Review & Tài liệu:** GitHub Actions CI (`.github/workflows/ci.yml`), Deploy Backend lên Render/Railway kết nối PostgreSQL Supabase, Review PR toàn bộ nhánh BE (TV2, TV3) và PR Integration Test (TV6); viết `docs/ARCHITECTURE.md`, `README.md` (Deployment Guide), vẽ **Component Diagram** & **Deployment Diagram**.

#### TV2 — BE Dev 2 (DB, Cư dân & Thống kê | 100% Backend)
- **Thiết kế CSDL (Prisma — 16 bảng):**
  - Thiết kế & maintain toàn bộ `backend/prisma/schema.prisma`, Prisma Migrations và `backend/prisma/seed.ts`:
    - *Nhóm Hệ thống (3):* `User`, `AuditLog`, `Notification`
    - *Nhóm Cư dân v1 (5):* `Apartment`, `Household`, `Resident`, `ResidentHistory`, `TemporaryResidence`
    - *Nhóm Tài chính v1 (6):* `FeeType`, `FeeRate`, `BillingPeriod`, `Invoice`, `InvoiceItem`, `Payment`
    - *Nhóm Mở rộng v2 (2):* `Vehicle`, `UtilityBill`
- **API phụ trách (~28 endpoints):**
  - Căn hộ & Hộ khẩu (7): `GET/POST /api/apartments`, `GET/POST/PATCH /api/households`, `POST /api/households/:id/split` (tách hộ), `PATCH /api/households/:id/change-head` (đổi chủ hộ).
  - Nhân khẩu & Biến động (5): `GET/POST/PATCH/DELETE /api/residents`, `GET /api/residents/history`.
  - Tạm trú/Tạm vắng & Cơ quan chức năng (4): `GET/POST/PATCH /api/temporary-residences`, `GET /api/residents/authority-export`.
  - Phương tiện gửi xe v2 (4): `GET/POST/PATCH/DELETE /api/vehicles`.
  - Thống kê, Dashboard & Xuất Excel/CSV (8): `GET /api/stats/dashboard`, `GET /api/stats/by-period`, `GET /api/stats/voluntary`, `GET /api/stats/debtors`, `GET /api/stats/v2-summary`, `GET /api/reports/export/monthly`, `GET /api/reports/export/voluntary` (mẫu sổ Hình 1-1), `GET /api/reports/export/utilities` (cài đặt `IReportExportStrategy`: `ExcelExportStrategy` dùng `exceljs` + `CsvExportStrategy`).
- **Test tự động:** 16–20 file **Jest Unit Test** (`backend/tests/unit/households/`, `residents/`, `vehicles/`, `stats/`, `reports/`) — tối thiểu 55 test cases.
- **Tài liệu & UML:** **Database ERD** (`docs/diagrams/erd.md` + ảnh export v1 & v2), **Product Vision & SRS** (`docs/PRODUCT_VISION.md`, `docs/SRS.md`).

#### TV3 — BE Dev 3 (Lõi Tài chính & Thu phí | 100% Backend)
- **Cài đặt mẫu thiết kế tài chính:**
  - `IFeeCalculationStrategy` + `FeeCalculator`: `AreaBasedFeeStrategy` (Phí dịch vụ 2.500–16.500đ/m² & Phí quản lý ≥7.000đ/m²), `VoluntaryFeeStrategy` (Đóng góp tự nguyện theo đợt), `ParkingFeeStrategy` (v2: 70.000đ/xe máy & 1.200.000đ/ô tô), `UtilityImportFeeStrategy` (v2: Điện–Nước–Internet).
  - `InvoiceStatusObserver` lắng nghe `PAYMENT_RECORDED` & `PAYMENT_VOIDED` để tự động cập nhật `UNPAID` ↔ `PARTIAL` ↔ `PAID`.
- **API phụ trách (~22 endpoints):**
  - Khoản thu & Bảng đơn giá (6): `GET/POST/PATCH/DELETE /api/fee-types`, `GET/POST /api/fee-rates`.
  - Kỳ thu & Hóa đơn v1 (5): `GET/POST /api/billing-periods`, `POST /api/billing-periods/:id/generate` (chống sinh trùng kỳ), `PATCH /api/billing-periods/:id/close`, `GET /api/invoices` (lọc cả hóa đơn thu hộ v2), `GET /api/invoices/:id`.
  - Đợt đóng góp tự nguyện (2): `GET/POST /api/voluntary-campaigns`.
  - Thu phí, Biên lai & Hủy phiếu (5): `POST /api/payments` (bọc `prisma.$transaction`, chống double-submit bằng `idempotencyKey`), `GET /api/payments`, `GET /api/payments/:id/receipt`, `POST /api/payments/:id/void`, `GET /api/households/:id/payment-history`.
  - v2.0 Gửi xe & Import Thu hộ Điện–Nước–Internet (4): `POST /api/billing-periods/:id/calculate-parking`, `GET /api/utilities/template`, `POST /api/utilities/import/preview` (parse & validate Excel/CSV từng dòng), `POST /api/utilities/import/commit`.
- **Test tự động:** 16–20 file **Jest Unit Test** phủ toàn bộ biên công thức 4 Strategy, đổi đơn giá, Transaction/Idempotency, Void/Rollback, `InvoiceStatusObserver`, parser Excel lỗi — tối thiểu 65 test cases.
- **Tài liệu & UML:** **Class Diagram** (chi tiết 5 Design Patterns), **Sequence Diagram** (6 luồng chính), **`docs/DESIGN_PATTERNS.md`**.

#### TV4 — FE Lead (Platform, Auth & Tài chính UI | 100% Frontend)
- **Kiến trúc Frontend & Shared UI Kit:**
  - Khởi tạo `frontend/` (React + Vite + Tailwind + JavaScript `.jsx` + React Router + React Hook Form + Zod), Axios client (tự động gửi Cookie, tự refresh token khi 401, gắn `Idempotency-Key` cho request thu tiền), `AuthContext`, `ProtectedRoute` theo RBAC, Layout chuẩn (Sidebar, Header, Breadcrumb).
  - Xây bộ component dùng chung (`components/ui/`): `DataTable` (phân trang/tìm kiếm), `Modal`, `ConfirmDialog`, `FormField`, `StatusBadge`, `Toast`, `LoadingSkeleton`, `EmptyState`.
  - Cấu hình deploy tự động lên **Vercel**, thiết lập Vitest + React Testing Library.
- **Màn hình UI `.jsx` phụ trách (14 màn hình):**
  - *Nhóm Auth & Hệ thống (4):* `LoginPage.jsx`, `ProfileChangePasswordPage.jsx`, `UserManagementPage.jsx`, `AuditLogPage.jsx`.
  - *Nhóm Khoản thu & Kỳ thu (5):* `FeeTypeListPage.jsx`, `FeeRateHistoryPage.jsx`, `BillingPeriodListPage.jsx`, `BillingPeriodDetailPage.jsx`, `VoluntaryCampaignPage.jsx`.
  - *Nhóm Thu phí & Biên lai (5):* `PaymentCollectionPage.jsx` (tìm hộ, chọn khoản nợ bắt buộc/tự nguyện/gửi xe/thu hộ, thanh toán đủ/một phần), `InvoiceDetailPage.jsx`, `ReceiptPrintPage.jsx`, `PaymentHistoryPage.jsx`, `VoidPaymentPage.jsx` (quản lý & đối chiếu phiếu hủy).
- **Test tự động:** 14–16 file **Vitest + RTL** (`frontend/src/__tests__/auth/`, `billing/`, `ui/`) — tối thiểu 45 test cases.
- **Tài liệu, UML & Review:** **Wireframe / Prototype** (Figma + export ảnh), **Use Case Diagram** (Tổng quan + 3 phân hệ), **Review PR cho TV5**, chủ trì **Slide thuyết trình**.

#### TV5 — FE Dev 2 (Cư dân, Thống kê & v2 UI | 100% Frontend)
- **Màn hình UI `.jsx` phụ trách (14 màn hình):**
  - *Nhóm Cư dân v1 (6):* `ApartmentListPage.jsx`, `HouseholdListPage.jsx`, `HouseholdDetailPage.jsx` (chi tiết hộ, tách hộ, đổi chủ hộ, lịch sử nộp phí theo hộ), `ResidentListPage.jsx`, `ResidentHistoryPage.jsx`, `TemporaryResidencePage.jsx`.
  - *Nhóm Dashboard, Thống kê & Xuất dữ liệu v1 (4):* `DashboardPage.jsx` (KPI cards + biểu đồ Recharts thu chi theo tháng & quỹ tự nguyện), `DebtLookupPage.jsx` (tra cứu công nợ đa tiêu chí), `ReportExportPage.jsx` (xuất Excel/CSV sổ thu phí & sổ quỹ mẫu Hình 1-1), `AuthorityExportPage.jsx` (xuất danh sách cư dân/tạm trú cho cơ quan chức năng).
  - *Nhóm v2.0 Gửi xe & Thu hộ Điện–Nước–Internet (4):* `VehicleManagementPage.jsx`, `ParkingFeeSummaryPage.jsx`, `UtilityImportPage.jsx` (tải file mẫu, kéo thả upload, bảng preview báo lỗi từng dòng, nút xác nhận phát hành), `UtilityReconciliationPage.jsx` (đối soát thu hộ điện/nước/internet).
- **Chất lượng UI:** Tối ưu **Responsive** (Desktop/Tablet/Mobile) và kiểm tra UX polish toàn bộ 28 màn hình.
- **Test tự động:** 14–16 file **Vitest + RTL** (`frontend/src/__tests__/residents/`, `stats/`, `v2/`) — tối thiểu 45 test cases.
- **Tài liệu & UML:** **Activity Diagram** (5 sơ đồ swimlane), **Product Backlog** (`docs/PRODUCT_BACKLOG.md` v1 & v2), hỗ trợ thiết kế **Slide thuyết trình**.

#### TV6 — QA Automation & PM (100% QA Automation & Contract)
- **API Contract & Mock (Tuần 1–2 & cập nhật Tuần 5):**
  - Chủ trì file chuẩn **`docs/api/openapi.yaml`** (Swagger UI tại `/api-docs`) và **`docs/api/bluemoon.postman_collection.json`** cho toàn bộ ~62 endpoints (v1 & v2).
  - Viết bộ **`frontend/src/mocks/handlers.js`** & **`frontend/src/mocks/data/*.json`** (MSW) khớp 100% OpenAPI để TV4 & TV5 code song song từ Tuần 2.
- **Code Test tự động (Tuần 3–7 — không sửa code nghiệp vụ):**
  - Viết 15–18 file **Integration Test tự động (Jest + Supertest)** tại `backend/tests/integration/*.it.test.ts` chạy trên PostgreSQL test DB, phủ đủ ~62 API endpoints của TV1–TV3 (happy path + validation 400 + unauthenticated 401 + RBAC 403 + duplicate/conflict 409).
  - Viết 4 file **E2E Test Scenario** (`tests/e2e/`) kiểm chứng 4 luồng liên phân hệ: (1) Cấp TK → Tạo hộ/Nhân khẩu → Tạm vắng; (2) Tạo kỳ thu → Thu tiền/Idempotency → Xuất sổ Excel; (3) Đăng ký xe → Kỳ thu v2 → Thu tiền; (4) Import Điện/Nước/Internet → Thu hộ → Đối soát.
  - Quản lý bộ **Test Data sạch** (`backend/tests/fixtures/`, tách biệt hoàn toàn dữ liệu PII thật).
- **Tài liệu PM, Báo cáo QA & Video Demo:**
  - Chủ trì **Sprint Backlogs** (S1 & S2), **User Stories**, **Traceability Matrix**, **Test Plan**, bộ **Manual Test Cases** (≥ 80 ca Functional/UI/RBAC).
  - Lập đủ 4 báo cáo tại `tests/reports/`: **Test Execution Report**, **Bug Report**, **Evidence** (ảnh CI xanh + coverage), **Regression Checklist** (sau Sprint 1 & Sprint 2).
  - Viết kịch bản, quay và dựng **Video Demo** (7–10 phút trên môi trường Deploy live).

---

### 2.3. Lịch trình chi tiết theo từng Tuần (Sprint 1: Tuần 1–4 | Sprint 2: Tuần 5–8)

| Tuần | Mục tiêu mốc | TV1 (BE Lead) | TV2 (BE DB/Cư dân/Stats) | TV3 (BE Tài chính) | TV4 (FE Lead/Auth/Thu phí) | TV5 (FE Cư dân/Stats/v2) | TV6 (QA Auto/PM) |
|---|---|---|---|---|---|---|---|
| **T1** | **Khởi tạo & Đóng băng Contract v1** | Dựng khung BE, `PrismaService` Singleton, `DomainEventBus`, GitHub Actions CI | Viết **Product Vision/SRS**, vẽ **ERD v1**, merge `schema.prisma` v1 + `seed.ts` | Thiết kế `IFeeCalculationStrategy`, `I*Repository`, review schema & contract | Dựng khung FE + Shared UI Kit + MSW setup; hoàn thiện **Wireframe v1** | Viết **Product Backlog** (v1 & v2); hỗ trợ hoàn thiện Wireframe Cư dân | Viết **User Stories**, **Sprint 1 Backlog**; chốt **`openapi.yaml` v1 + Postman + Mock JSON** |
| **T2** | **Core Auth, Hộ khẩu & Khoản thu v1** | Hoàn thành BE Auth (JWT Cookie, RBAC, Rate-limit), User CRUD, Audit Log + Jest Unit | Hoàn thành BE Căn hộ, Hộ khẩu, Tách hộ, Đổi chủ hộ, Nhân khẩu, Biến động + Jest Unit | Hoàn thành BE Loại phí, Đơn giá, Kỳ thu tháng (`AreaBasedFeeStrategy`) + Jest Unit | Vẽ **Use Case Diagram**; code UI Login, Profile/Đổi MK, User Mgmt, Audit Log (dùng Mock) | Code UI Căn hộ, Hộ khẩu, Chi tiết hộ/Tách hộ, Nhân khẩu, Biến động (dùng Mock) | Hoàn thành **Test Plan** & Ma trận RBAC; dựng khung **Supertest IT** + **Test Fixtures**; viết IT cho Auth (TV1) |
| **T3** | **Thu phí, Tạm trú & Thống kê v1** | Hoàn thiện `AuditLogObserver` & `NotificationObserver`; viết **Component Diagram**; review PR TV2/TV3 | Hoàn thành BE Tạm trú/Tạm vắng, Xuất cơ quan chức năng, Dashboard KPI & Xuất Excel (`ExcelExportStrategy`) + Unit | Hoàn thành BE Tự nguyện (`VoluntaryFeeStrategy`), Thu phí Transaction/Idempotency, Hủy phiếu, `InvoiceStatusObserver` + Unit | Code UI Khoản thu, Đơn giá, Kỳ thu, Đợt tự nguyện, Thu phí & In biên lai + nối API thật + Vitest | Vẽ **Activity Diagram** v1; code UI Tạm trú/Tạm vắng, Dashboard KPI, Tra cứu công nợ, Xuất Excel + nối API thật + Vitest | Code **Supertest IT** cho Hộ khẩu/Nhân khẩu/Tạm trú (TV2) & Khoản thu/Thu phí (TV3); mở Bug Issue sớm |
| **T4** | **Tích hợp, Deploy & Đóng Sprint 1 (v1.0)** | Deploy BE (Render) + DB (Supabase), cấu hình CORS/Cookie prod; viết **Deployment Diagram** v1 | Fix bug IT/FE; rà soát query/index thống kê; đồng bộ **ERD v1** với DB thật | Vẽ **Class Diagram** & **Sequence Diagram** (bản v1); fix bug biên tài chính | Deploy FE (**Vercel**) nối BE prod; hoàn thiện Vitest 14 màn; review PR TV5 | Hoàn thiện UI Xuất cơ quan chức năng + Vitest nhóm v1; fix bug UI | Code **Supertest IT** Thống kê/Export; chạy **E2E v1** trên bản live; xuất **4 Báo cáo kiểm thử Sprint 1** |
| **T5** | **Mở rộng Contract, Schema & BE v2.0** | Hardening bảo mật (Audit log thao tác v2, rà soát RBAC); hỗ trợ nâng cấp CI chạy cả IT | Migration `schema.prisma` v2 (`Vehicle`, `UtilityBill`), cập nhật `seed.ts` & **ERD v2**; code BE **Phương tiện gửi xe** + Unit | Code **`ParkingFeeStrategy`** (70k/1.2M) + **`UtilityImportFeeStrategy`** + BE Upload/Preview/Commit Excel **Điện–Nước–Internet** + Unit | Cập nhật **Wireframe** & **Use Case Diagram** v2; nâng cấp màn **Thu phí** hỗ trợ gộp Phí chung cư + Gửi xe + Thu hộ + Tự nguyện | Code UI **Quản lý Phương tiện & Bảng phí gửi xe** (dùng Mock v2 của TV6) | Lập **Sprint 2 Backlog**; cập nhật **`openapi.yaml` v2 + Mock JSON v2**; viết Manual Test Cases v2 |
| **T6** | **Hoàn thiện FE v2.0 & Nối luồng toàn hệ thống** | Audit bảo mật toàn bộ 62 endpoints; viết **Deployment Guide** hoàn chỉnh (`README.md`) | Code BE **Thống kê v2 & Xuất báo cáo đối soát Thu hộ** + Jest Unit | Hoàn thiện Jest Unit cho toàn bộ ca lỗi file Excel thu hộ & tính phí xe theo ngày ngừng gửi | Hoàn thiện Vitest nhóm Thu phí v2; review PR v2 của TV5 | Code UI **Import & Đối soát Thu hộ Điện–Nước–Internet**, cập nhật **Dashboard v2** + nối API thật + Vitest; tối ưu **Responsive** toàn app | Code **Supertest IT** cho toàn bộ API v2 (Phương tiện, Phí gửi xe, Import Điện/Nước/Internet, Thống kê v2) |
| **T7** | **Code Freeze & Hoàn thiện toàn bộ UML/Docs** | Cập nhật **Component & Deployment Diagram** bản cuối; đảm bảo GitHub Actions CI xanh 100% | Hoàn thiện **Product Vision/SRS** & **ERD** bản cuối khớp 100% DB production | Hoàn thiện **Class Diagram**, **Sequence Diagram** (đủ v1+v2) & **`DESIGN_PATTERNS.md`** | Sửa dứt điểm lỗi UI từ QA; dựng bản nháp hoàn chỉnh **Slide thuyết trình** | Cập nhật **Activity Diagram** (thêm luồng Import thu hộ) & **Product Backlog** bản cuối; hỗ trợ làm Slide | Chạy full **E2E v1 + v2** & **Regression Checklist** trên bản live; hoàn thiện **Traceability Matrix** |
| **T8** | **Nghiệm thu cuối kỳ, Slide & Video Demo** | Kiểm tra link Deploy prod + bộ tài khoản test; cùng TV6 chốt số liệu sheet `Commits & PRs` & `Thành viên & Đóng góp` | Kiểm tra DB prod & kịch bản reset seed demo sạch; chuẩn bị trả lời phần DB/ERD | Rà soát slide giải trình **5 Design Patterns** & demo kỹ thuật giao dịch thu phí | Hoàn thiện **Slide thuyết trình bản cuối**, format đồng bộ số liệu với Checklist | Rà soát cuối cùng giao diện demo live; phối hợp quay phần Dashboard/v2 trong Video | Hoàn thiện **4 Báo cáo kiểm thử cuối kỳ**; quay & biên tập **Video Demo (7–10 phút)**; nghiệm thu đủ **15/15 mục Checklist** |

---

## 3. Bảng ánh xạ đầy đủ 15 đầu mục Checklist & 5 Design Patterns

### 3.1. Ánh xạ 15 đầu mục giao nộp (Khớp 100% khung file Checklist Excel)

| STT | Đầu mục giao nộp | Mục con & Sản phẩm cụ thể trong Repo | Chủ trì (Owner) | Phối hợp | Hạn chốt |
|---:|---|---|---|---|---|
| **1** | **Product Vision** | `docs/PRODUCT_VISION.md`, `docs/SRS.md` (bài toán BlueMoon, phạm vi v1/v2, NFR) | **TV2** | TV1, TV6 | T1 (final T7) |
| **2** | **Product Backlog** | `docs/PRODUCT_BACKLOG.md` (~24 PBI: 16 PBI v1.0 + 8 PBI v2.0 kèm AC) | **TV5** | TV2, TV6 | T1 (final T7) |
| **3** | **Sprint Backlogs** | `docs/sprint-1/SPRINT1_BACKLOG.md` & `docs/sprint-2/SPRINT2_BACKLOG.md` (2/2 Sprint) | **TV6** | TV1, TV4 | T1 & T5 |
| **4** | **User Stories** | `docs/USER_STORIES.md` (~45 User Stories theo 6 Epics + NFR) | **TV6** | TV5, TV2 | T1 |
| **5** | **Prototype / Wireframe** | Link Figma + ảnh export tại `docs/wireframes/` (~28 màn hình v1 & v2) | **TV4** | TV5 | T1 (v1), T5 (v2) |
| **6** | **UML Diagrams (6 loại)** | Lưu file nguồn Mermaid/Draw.io + ảnh `.png` trong `docs/diagrams/`: | | | |
| | 6.1. Use Case Diagram | 1 sơ đồ tổng quan + 3 sơ đồ chi tiết (Auth/Cư dân, Thu phí/Quỹ, Gửi xe/Thu hộ) | **TV4** | TV5 | T2 (update T5) |
| | 6.2. Activity Diagram | 5 sơ đồ swimlane (Auth/RBAC, Biến động nhân khẩu, Tạo kỳ thu, Thu phí/Hủy phiếu, Import thu hộ) | **TV5** | TV3 | T3 (update T7) |
| | 6.3. Class Diagram | Sơ đồ lớp BE chi tiết thể hiện đủ **5 Design Patterns** + Domain Models | **TV3** | TV1, TV2 | T4 (update T7) |
| | 6.4. Sequence Diagram | 6 sơ đồ trình tự bám sát Controller→Service→Repository→Prisma thực tế | **TV3** | TV1, TV2 | T4 (update T7) |
| | 6.5. Component Diagram | Kiến trúc thành phần SPA React ↔ Express/Middleware/Services/Repositories ↔ PostgreSQL | **TV1** | TV4 | T3 (update T7) |
| | 6.6. Deployment Diagram | Hạ tầng thực tế: Browser → Vercel → Render/Railway → Supabase PostgreSQL + GitHub Actions CI | **TV1** | TV4 | T4 (update T7) |
| **7** | **Database ERD** | `docs/diagrams/erd.md` + ảnh `.png` khớp 100% 16 bảng trong `schema.prisma` (v1 & v2) | **TV2** | TV3, TV1 | T1 (v1), T5 (v2) |
| **8** | **Test (6 thành phần)** | Toàn bộ cấu trúc kiểm thử trong `backend/tests/`, `frontend/src/__tests__/`, `tests/`: | | | |
| | 8.1. Test Plan | `tests/TEST_PLAN.md` (phạm vi, chiến lược, ma trận RBAC × 62 API × 28 màn) | **TV6** | TV1, TV4 | T2 |
| | 8.2. Functional Test Case | Bộ Jest Unit Test BE (**TV1, TV2, TV3**) + Đặc tả chức năng thủ công (**TV6**) | **TV3** (Unit BE) / **TV6** (Manual) | TV1, TV2 | Liên tục T2–T7 |
| | 8.3. UI Test Case | Bộ Vitest + RTL (**TV4, TV5**) + Đặc tả UI/Route thủ công (**TV6**) | **TV4** (Vitest) / **TV6** (Manual) | TV5 | Liên tục T2–T7 |
| | 8.4. Integration Test Case | 15–18 file **Jest + Supertest** phủ 100% ~62 API endpoints trên PostgreSQL test DB | **TV6** | TV1, TV2, TV3 | T2–T7 |
| | 8.5. Test Scenario (E2E) | 4 kịch bản E2E liên phân hệ (v1 & v2) tại `tests/e2e/` | **TV6** | TV3, TV4, TV5 | T4 & T7 |
| | 8.6. Test Data | `backend/tests/fixtures/` + `frontend/src/mocks/` (**TV6**) & `prisma/seed.ts` (**TV2**) | **TV6** | TV2 | T1–T2 & T5 |
| **9** | **Báo cáo kiểm thử** | Đủ 4 mục con trong `tests/reports/`: | | | |
| | 9.1. Test Execution Report | Thống kê kết quả Unit + IT + Vitest + Manual + Coverage sau S1 & S2 | **TV6** | Cả nhóm | T4 & T8 |
| | 9.2. Bug Report | Danh sách lỗi, mức độ, link PR fix & xác nhận đóng lỗi | **TV6** | TV1–TV5 | T4 & T8 |
| | 9.3. Evidence | Ảnh chụp GitHub Actions CI xanh, log chạy Supertest/Vitest, bảng Coverage | **TV6** | TV1, TV4 | T4 & T8 |
| | 9.4. Regression Checklist | Danh sách kiểm tra hồi quy trước khi đóng release v1.0 & v2.0 | **TV6** | TV4, TV5 | T4 & T8 |
| **10** | **5 Design Patterns** | `docs/DESIGN_PATTERNS.md` + mã nguồn thật (chi tiết tại mục 3.2 bên dưới) | **TV3** | TV1, TV2, TV4 | T7 |
| **11** | **Increment cuối** | Đủ 6 mục con: **Traceability Matrix** (TV6), **Deployment Guide** (TV1), **Source + CI Build** (TV1), **Môi trường Deploy** Vercel+Render+Supabase (TV1 & TV4), **DB + Account** (TV2 & TV1), **Link Demo Live + Tài khoản test** (TV1 & TV4) | **TV1** | TV2, TV4, TV6 | T8 |
| **12** | **Hoàn thành US / PBI** | 100% PBI Sprint 1 (v1.0) & 100% PBI Sprint 2 (v2.0) | **TV6** | Cả nhóm | T4 & T8 |
| **13** | **Tổng hợp kỹ thuật** | Bảng tổng hợp API/UI/DB/Docs/Test trích xuất từ GitHub vào sheet Excel | **TV1** | TV6 | T8 |
| **14** | **Slide trình bày** | Slide bảo vệ 15–20 trang (Bài toán, Kiến trúc, 5 Patterns, Demo v1+v2, Test, Đóng góp) | **TV4** | TV5, TV3 | T8 |
| **15** | **Video demo** | Video 7–10 phút quay thao tác live trên Vercel + Render (v1.0 + v2.0) | **TV6** | TV4, TV5 | T8 |

---

### 3.2. Áp dụng thực tế 5 Design Patterns trên Express + TypeScript + Prisma (Bám sát Class Diagram)

| Design Pattern | Người cài đặt chính | Vị trí file thực tế | Cài đặt cụ thể để vẽ Class Diagram & bảo vệ |
|---|---|---|---|
| **1. Singleton** | **TV1** | `backend/src/lib/prisma.ts`<br>`backend/src/events/DomainEventBus.ts` | `PrismaService.getInstance()` giữ duy nhất 1 connection pool `PrismaClient` tới Supabase; `DomainEventBus.getInstance()` giữ duy nhất 1 kênh phát/nhận sự kiện trong toàn ứng dụng. |
| **2. MVC Architecture** | **TV1–TV5** | `backend/src/` & `frontend/src/` | **BE:** `Routes` → `Controllers` (HTTP I/O) → `Services` (Nghiệp vụ) → `Repositories` + Prisma (Model). **FE:** `Pages/Components` (View) ↔ `Hooks/Context` (Controller/State) ↔ `Services/Types` (Model). |
| **3. Repository** | **TV1, TV2, TV3** | `backend/src/repositories/interfaces/*.ts`<br>`backend/src/repositories/prisma/*.ts` | Interface `IUserRepository`, `IHouseholdRepository`, `IResidentRepository`, `IFeeRepository`, `IPaymentRepository`, `IVehicleRepository`, `IUtilityBillRepository` và lớp `Prisma*Repository` inject vào Service qua constructor → giúp TV1–TV3 viết **Jest Unit Test** bằng Mock Repository mà không cần DB thật. |
| **4. Strategy** | **TV3** (Tính phí)<br>**TV2** (Xuất file) | `backend/src/patterns/strategies/fee/`<br>`backend/src/patterns/strategies/export/` | **Tính phí (`IFeeCalculationStrategy`):** `AreaBasedFeeStrategy` (dịch vụ/quản lý theo m²), `VoluntaryFeeStrategy` (quỹ tự nguyện), `ParkingFeeStrategy` (v2: 70k/1.2M), `UtilityImportFeeStrategy` (v2: điện/nước/internet).<br>**Xuất báo cáo (`IReportExportStrategy`):** `ExcelExportStrategy` (`.xlsx`) & `CsvExportStrategy` (`.csv`). |
| **5. Observer** | **TV1** (Bus + Audit/Notif)<br>**TV3** (InvoiceStatus) | `backend/src/events/DomainEventBus.ts`<br>`backend/src/events/observers/*.ts` | Subject `DomainEventBus` phát sự kiện (`ACCOUNT_CREATED`, `RESIDENCY_CHANGED`, `BILLING_PERIOD_PUBLISHED`, `PAYMENT_RECORDED`, `PAYMENT_VOIDED`) tới 3 Concrete Observer (`IDomainObserver`): `AuditLogObserver`, `InvoiceStatusObserver`, `NotificationObserver`. |

---

## 4. Bảng KPI định lượng công bằng (Khớp sheet `Thành viên & Đóng góp`)

Các cột dưới đây ánh xạ trực tiếp với sheet **`Thành viên & Đóng góp`** trong file Excel mẫu. Các ô ghi **`0 (theo chuyên môn)`** là hoàn toàn bình thường theo cơ cấu tách cứng **3 BE – 2 FE – 1 QA** để cuối kỳ đánh giá đúng vai trò, tránh hiểu nhầm.

| Thành viên | Vai trò (WBS / Dự án) | PR Merged / Commit trên `main` (tối thiểu – mục tiêu) | API Endpoint (tạo mới) | Màn hình UI `.jsx` (tạo mới) | Bảng DB (`schema.prisma`) | File Test tự động (Unit / IT / Vitest) | Báo cáo kiểm thử & Tài liệu trọng tâm |
|---|---|---:|---:|---:|---:|---|---|
| **TV1** | BE Lead / Platform & Security | 10 – 14 PR (≥ 25 commits) | **12** | 0 *(100% BE)* | 0 *(review 16 bảng)* | **12–15** file (Unit BE: ≥ 45 ca) | CI/CD, Deploy BE+DB, `ARCHITECTURE.md`, Component & Deployment Diagram, Deployment Guide |
| **TV2** | BE Dev 2 / DB, Cư dân & Thống kê | 12 – 16 PR (≥ 30 commits) | **28** | 0 *(100% BE)* | **16** (v1 & v2 + `seed.ts`) | **16–20** file (Unit BE: ≥ 55 ca) | Database ERD (v1 & v2), Product Vision & SRS, bộ dữ liệu mẫu `seed.ts` |
| **TV3** | BE Dev 3 / Lõi Tài chính & Thu phí | 12 – 16 PR (≥ 30 commits) | **22** | 0 *(100% BE)* | 0 *(review 7 bảng TC)* | **16–20** file (Unit BE: ≥ 65 ca) | Class Diagram (5 Patterns), Sequence Diagram, `DESIGN_PATTERNS.md` |
| **TV4** | FE Lead / Platform, Auth & Tài chính UI | 12 – 16 PR (≥ 30 commits) | 0 *(100% FE)* | **14** (+ Shared UI Kit) | 0 *(100% FE)* | **14–16** file (Vitest FE: ≥ 45 ca) | Deploy Vercel, Wireframe/Prototype, Use Case Diagram, chủ trì Slide thuyết trình |
| **TV5** | FE Dev 2 / Cư dân, Thống kê & v2 UI | 12 – 16 PR (≥ 30 commits) | 0 *(100% FE)* | **14** (+ Responsive) | 0 *(100% FE)* | **14–16** file (Vitest FE: ≥ 45 ca) | Activity Diagram, Product Backlog (v1 & v2), hỗ trợ Slide thuyết trình |
| **TV6** | QA Automation & PM | 10 – 14 PR (≥ 25 commits) | 0 *(100% QA)* | 0 *(100% QA)* | 0 *(100% QA)* | **19–22** file (15–18 Supertest IT + 4 E2E: ≥ 90 ca) | OpenAPI + Postman + Mock JSON, Test Plan, ≥ 80 Manual Cases, 4 Báo cáo QA, Sprint Backlogs, User Stories, Traceability Matrix, Video Demo |
| **Tổng nhóm** | **6 thành viên (3 BE – 2 FE – 1 QA)** | **68 – 92 PR (≥ 170 commits)** | **62** | **28** | **16** | **~91 – 109 file (≥ 345 ca tự động)** | **Hoàn thành 15/15 đầu mục Checklist (100%)** |

### Thang quy đổi điểm đóng góp nội bộ (100 điểm minh bạch)
- **40 điểm — Sản phẩm chuyên môn:** Đạt đủ định mức API (BE) / Màn hình UI (FE) / Contract + IT + E2E (QA), chạy đúng Acceptance Criteria.
- **20 điểm — Kiểm thử & Chất lượng:** Đạt đủ số lượng test tự động/thủ công, CI xanh, xử lý triệt để Bug Critical/Major đúng hạn.
- **20 điểm — Tài liệu, UML & Sản phẩm giao nộp:** Nộp đúng hạn các mục Checklist được phân công, sơ đồ khớp 100% với code.
- **10 điểm — Review PR & Phối hợp:** Đảm bảo SLA review ≤ 12–24 giờ (TV1 review BE/IT, TV4 review FE/Mock), cập nhật tiến độ đều trên GitHub Projects.
- **10 điểm — Kỷ luật tiến độ:** Hoàn thành đúng hạn mốc đóng Sprint 1 (cuối Tuần 4) và Code Freeze (cuối Tuần 7).

---

## 5. Quy ước Git & Cơ chế tránh lệch API giữa FE – BE

### 5.1. Quy ước nhánh Git, Commit & Luồng Merge PR

- **Chiến lược nhánh (Trunk-Based với Branch Protection trên `main`):**
  - Cấm push trực tiếp lên `main`. Mọi thay đổi phải đi qua Pull Request (PR).
  - Quy tắc đặt tên nhánh phân tách rõ chuyên môn:
    - Backend: `feat/be-auth-rbac` (TV1), `feat/be-households-stats` (TV2), `feat/be-billing-strategy` (TV3)
    - Frontend: `feat/fe-payment-ui` (TV4), `feat/fe-residents-dashboard-ui` (TV5)
    - QA/Contract: `test/it-billing-supertest` (TV6), `docs/api-contract-v2` (TV6)
    - Sửa lỗi / Tài liệu: `fix/be-payment-idempotency`, `fix/fe-debt-filter`, `docs/uml-class-diagram`
- **Conventional Commits bắt buộc:** `feat(be-billing): ...`, `feat(fe-residents): ...`, `test(it-auth): ...`, `docs(erd): ...`, `fix(fe-ui): ...`.
- **Luồng Merge PR (4 bước cứng):**
  1. PR nhỏ gọn (< 500 dòng), mô tả rõ PBI liên quan và kết quả chạy test local.
  2. **GitHub Actions CI** chạy tự động và bắt buộc **xanh 100%**: `typecheck` + `lint` + `jest unit` + `vitest` + `build` (và chạy `supertest IT` với service container PostgreSQL).
  3. **Approve bắt buộc theo chuyên môn:**
     - PR của **TV2, TV3, TV6 (IT)** → **TV1** approve.
     - PR của **TV1** → **TV2** approve.
     - PR của **TV5, TV6 (Mock JSON)** → **TV4** approve.
     - PR của **TV4** → **TV5** approve.
     - PR sửa **`docs/api/openapi.yaml`** → cần **TV6** + đại diện BE (**TV1**) + đại diện FE (**TV4**) cùng approve.
  4. Merge bằng **Merge Commit** (giữ nguyên lịch sử commit con rõ ràng để thống kê sheet `Commits & PRs`) và xóa nhánh phụ.

### 5.2. Cơ chế "Contract-First" dùng Swagger & Mock JSON của TV6 để FE–BE chạy song song không lệch API

Đây là mắt xích sống còn của mô hình **3 BE – 2 FE – 1 QA**:

1. **Bước 1 — Khóa hợp đồng API trước khi code (Tuần 1 cho v1, đầu Tuần 5 cho v2):**
   - TV6 chủ trì viết **`docs/api/openapi.yaml`** (OpenAPI 3.0) quy định rõ từng endpoint: URL, HTTP Method, Query Params, Request Body, Response JSON (`camelCase` thống nhất 100%), mã lỗi chuẩn (`400`, `401`, `403`, `404`, `409`) và cấu trúc phân trang `{ items, total, page, limit }`.
   - TV1, TV2, TV3 (BE) và TV4, TV5 (FE) cùng review và ký duyệt PR chốt `openapi.yaml`.
2. **Bước 2 — TV6 phát hành bộ Mock JSON & MSW Handlers ngay cuối Tuần 1:**
   - Từ `openapi.yaml`, TV6 tạo `frontend/src/mocks/data/*.json` và `frontend/src/mocks/handlers.js` (dùng **Mock Service Worker - MSW** hoặc JSON server) giả lập đủ phản hồi thành công lẫn lỗi (400/403/409).
   - Từ thứ 2 Tuần 2, TV4 và TV5 chạy `VITE_USE_MOCK=true npm run dev` để code giao diện, form validation, phân trang và viết Vitest **mà không phải chờ bất kỳ API thật nào từ TV1–TV3**.
3. **Bước 3 — Kiểm chứng hợp đồng tự động bằng Supertest IT của TV6:**
   - Ngay khi TV1/TV2/TV3 merge PR của một module API, TV6 chạy **Jest + Supertest** kiểm tra phản hồi thật của BE có khớp chính xác schema trong `openapi.yaml` hay không. Nếu BE trả sai tên trường hoặc thiếu mã lỗi → CI báo đỏ và TV6 mở Bug Issue ngay trong ngày.
4. **Bước 4 — Quy tắc "Chống đổi API ngầm" & Ghép nối thứ 6 hàng tuần:**
   - BE tuyệt đối không tự ý đổi tên trường JSON/URL đã chốt. Nếu bắt buộc đổi, phải mở PR sửa `docs/api/openapi.yaml` trước, tag **TV6** (cập nhật Mock + IT) và **TV4/TV5** (cập nhật FE) vào xác nhận.
   - Chiều thứ 6 hàng tuần tổ chức **Integration Sync (45 phút)**: TV4 & TV5 tắt `VITE_USE_MOCK` cho các module đã hoàn thành trong tuần, gọi trực tiếp API thật từ nhánh `main` của BE để xác nhận thông luồng, tuyệt đối không dồn tích hợp sang tuần cuối.

---

## Phụ lục A: Phương án điều chỉnh tự động nếu nhóm CHỈ chọn làm v1.0 (Bỏ v2.0)

Nếu nhóm thống nhất rút gọn phạm vi chỉ làm **v1.0** (bỏ Phí gửi xe & Thu hộ Điện–Nước–Internet), áp dụng ngay 2 điều chỉnh chuyển tải sau để giữ nguyên mức **~16–17% effort/người** mà **không phá vỡ ranh giới 3 BE – 2 FE – 1 QA**:

1. **Cân bằng nhóm Backend (Chuyển nhóm API Thống kê & Xuất báo cáo từ TV2 → TV3):**
   - **TV2** bỏ 4 API Phương tiện + 2 API Thống kê v2 + chuyển **6 API Thống kê/Dashboard/Xuất Excel v1** sang cho TV3 → TV2 tập trung trọn vẹn **14 bảng DB v1 (`schema.prisma` + `seed.ts`) + 16 API Căn hộ/Hộ khẩu/Nhân khẩu/Biến động/Tạm trú-Tạm vắng/Cơ quan chức năng**.
   - **TV3** bỏ 4 API v2 (Gửi xe + Import thu hộ), nhận thêm **6 API Thống kê/Dashboard/Xuất Excel v1** (`ExcelExportStrategy` / `CsvExportStrategy`) → TV3 phụ trách **18 API Tài chính v1 + 6 API Thống kê/Export = 24 API**.
   - **TV1** giữ nguyên **12 API Auth/Tài khoản/Audit + Security + CI/Deploy**.
2. **Cân bằng nhóm Frontend (Chuyển 2 màn hình Quản lý tài khoản & Audit Log từ TV4 → TV5):**
   - **TV4** chuyển `UserManagementPage.jsx` và `AuditLogPage.jsx` sang TV5 → TV4 phụ trách **FE Platform/Shared UI Kit + Deploy Vercel + 12 màn hình** (Login, Profile/Đổi MK, 5 màn Khoản thu/Kỳ thu/Tự nguyện, 5 màn Thu phí/Biên lai/Hủy phiếu).
   - **TV5** bỏ 4 màn hình v2 (Phương tiện, Phí gửi xe, Import & Đối soát Điện–Nước–Internet), nhận thêm 2 màn `UserManagementPage.jsx` & `AuditLogPage.jsx` → TV5 phụ trách **12 màn hình** (6 màn Cư dân + 4 màn Dashboard/Tra cứu/Xuất báo cáo + 2 màn Quản lý tài khoản/Audit) + Responsive toàn app.
3. **TV6 (QA Automation & PM):** Giữ nguyên toàn bộ vai trò, phạm vi rút gọn còn **~52 API Integration Tests + 2 E2E Scenarios v1**, đẩy mạnh độ sâu kiểm thử bảo mật RBAC & hiệu năng.
