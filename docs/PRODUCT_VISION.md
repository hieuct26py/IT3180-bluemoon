# TÀI LIỆU TẦM NHÌN SẢN PHẨM (PRODUCT VISION)
## HỆ THỐNG QUẢN LÝ CHUNG CƯ & THU PHÍ BLUEMOON

| Thuộc tính | Thông tin |
|---|---|
| **Tên dự án** | BlueMoon Apartment Management System |
| **Học phần** | IT3180 – Nhập môn Công nghệ Phần mềm (HUST) |
| **Phiên bản tài liệu** | v2.0 (Final Release Sync — **v1.0** & **v2.0**) |
| **Người chủ trì (Owner)** | TV2 — Backend Dev 2 (Cư dân, Thống kê & CI/CD) |
| **Phối hợp rà soát** | TV1 (BE Lead), TV6 (QA Automation & PM) |
| **Cập nhật lần cuối** | 2026-12-22 |

---

## 1. Bối cảnh thực tế & Bài toán cần giải quyết (Business Context)

### 1.1. Thông tin đối tượng quản lý
- **Công trình:** Chung cư **BlueMoon**, tọa lạc tại khu vực **ngã tư Văn Phú** (Hà Nội).
- **Tiến độ xây dựng:** Khởi công năm **2021**, hoàn thành và bàn giao đưa vào sử dụng năm **2023**.
- **Quy mô hạ tầng:**
  - Diện tích mặt bằng: **450 m²**.
  - Chiều cao: **30 tầng**, phân khu gồm: **1 tầng kiot (tầng 1)**, **4 tầng đế**, **24 tầng nhà ở** và **1 tầng penthouse**.
- **Đơn vị vận hành:** **Ban quản trị (BQT) chung cư BlueMoon** do cư dân sinh sống tại tòa nhà bầu ra, trực tiếp quản lý hồ sơ cư dân, định mức thu phí hàng tháng và các đợt vận động quỹ tự nguyện cùng tổ dân phố/chính quyền địa phương.

### 1.2. Hiện trạng & Vấn đề cốt lõi (Problem Statement)

| Khía cạnh | Thực trạng hiện nay (Quản lý thủ công) | Tác động tiêu cực (Impact) |
|---|---|---|
| **Hồ sơ cư trú** | Lưu trữ rải rác trên nhiều file Excel và sổ giấy riêng biệt. | Khó theo dõi biến động nhân khẩu (chuyển đến/đi, tách hộ, đổi chủ hộ, tạm trú/tạm vắng); mất nhiều giờ tổng hợp khi cơ quan chức năng yêu cầu trích xuất dữ liệu. |
| **Lập kỳ thu & Công nợ** | Kế toán tính tay phí dịch vụ và phí quản lý theo diện tích từng căn hộ mỗi tháng. | Tốn thời gian, dễ nhầm đơn giá hoặc áp sai diện tích; không lưu được snapshot đơn giá khi BQT điều chỉnh mức phí. |
| **Thu phí & Quỹ tự nguyện** | Ghi chép sổ tay theo từng cột quỹ (tương tự mẫu *Danh sách các hộ góp quỹ tự nguyện* của Khu dân cư 2 – Phường Khương Đình) và ký nhận thủ công. | Dễ ghi trùng giao dịch, khó theo dõi nộp một phần (`PARTIAL`), không có quy trình hủy phiếu sai sót có kiểm soát. |
| **Mở rộng dịch vụ (v2.0)** | Quản lý xe máy/ô tô gửi hầm và thu hộ tiền Điện–Nước–Internet trên các bảng kê tách rời. | Dễ sót phương tiện đã ngừng gửi, lẫn lộn doanh thu vận hành của BQT với tiền thu hộ cho nhà cung cấp dịch vụ. |
| **Bảo mật & Minh bạch** | Không phân quyền rõ ràng, không lưu vết ai đã sửa đơn giá hay hủy phiếu thu. | Tiềm ẩn rủi ro thất thoát tài chính, khó đối soát và giải trình trước hội nghị nhà chung cư. |

---

## 2. Tuyên bố Tầm nhìn Sản phẩm (Product Vision Statement)

> **Dành cho** Ban quản trị chung cư BlueMoon (Trưởng BQT, Kế toán/Thủ quỹ, Cán bộ hành chính),  
> **những người** cần số hóa toàn diện công tác quản lý căn hộ, hộ khẩu – nhân khẩu, thu phí định kỳ, quỹ đóng góp tự nguyện, phí gửi xe và thu hộ dịch vụ một cách chính xác và minh bạch;  
> **Hệ thống BlueMoon** là một **ứng dụng web quản trị tập trung, hiện đại và bảo mật cao**,  
> **giúp** tự động hóa phát hành kỳ thu theo diện tích & phương tiện, chống trùng lặp giao dịch thu tiền, lưu vết kiểm toán mọi thao tác nhạy cảm và kết xuất báo cáo Excel/CSV đúng biểu mẫu thực tế chỉ trong vài giây.  
> **Khác với** phương thức sổ sách giấy và bảng tính Excel rời rạc dễ sai sót,  
> **sản phẩm của chúng tôi** kết hợp kiến trúc phân tầng chuẩn hóa (React + Express + Prisma/PostgreSQL), bảo mật Dual-Token JWT/HttpOnly Cookie + Soft-Disable + RBAC, cùng giao dịch CSDL nguyên tử (`ACID` + `Idempotency-Key`) đảm bảo dữ liệu cư dân và tài chính luôn nhất quán 100%.

---

## 3. Mục tiêu Nghiệp vụ & Chỉ số Thành công (Objectives & Success Metrics)

| Mã | Mục tiêu nghiệp vụ | Chỉ số đo lường thành công (Success Criteria) |
|---|---|---|
| **OBJ-01** | Số hóa 100% hồ sơ cư dân, căn hộ, hộ khẩu & biến động cư trú | Quản lý trọn vòng đời căn hộ, tách hộ, đổi chủ hộ, tạm trú/tạm vắng và xuất gói dữ liệu cho cơ quan chức năng trong **< 5 giây**. |
| **OBJ-02** | Tự động hóa lập kỳ thu & đảm bảo toàn vẹn tài chính | Phát hành bảng kê hóa đơn cho toàn bộ hộ đang cư trú chỉ bằng **1 thao tác** (chống sinh trùng kỳ); **0%** giao dịch thu trùng lặp nhờ `Idempotency-Key` + `prisma.$transaction`. |
| **OBJ-03** | Minh bạch hóa quản trị & kiểm toán nội bộ | **100%** thao tác nhạy cảm (cấp/khóa tài khoản, biến động nhân khẩu, đổi đơn giá, phát hành kỳ thu, thu/hủy phiếu) được tự động ghi nhận vào `audit_logs` qua `AuditLogObserver`. |
| **OBJ-04** | Trực quan hóa thống kê & chuẩn hóa biểu mẫu xuất báo cáo | Dashboard hiển thị tức thời KPI thu chi, tỷ lệ hoàn thành, công nợ tồn; xuất file `.xlsx`/`.csv` (bao gồm **Sổ quỹ tự nguyện chuẩn mẫu Hình 1-1** và bảng đối soát thu hộ tách bạch doanh thu). |
| **OBJ-05** | Mở rộng trọn vẹn nghiệp vụ v2.0 & sẵn sàng vận hành Cloud | Tích hợp hoàn chỉnh Phí gửi xe (70.000đ/xe máy, 1.200.000đ/ô tô) và Import/Đối soát Điện–Nước–Internet; triển khai live ổn định trên **Vercel + Render + Supabase** với CI xanh 100%. |

---

## 4. Các bên liên quan & Đối tượng sử dụng (Stakeholders & User Personas)

Hệ thống phục vụ **nội bộ Ban quản trị** (mọi chức năng đều yêu cầu đăng nhập và phân quyền theo mô hình RBAC 3 vai trò):

| Vai trò (Role) | Đối tượng thực tế | Mục tiêu chính khi sử dụng hệ thống |
|---|---|---|
| **`ADMIN`** | Trưởng BQT / Quản trị viên | Cấp tài khoản, phân quyền RBAC, vô hiệu hóa mềm (Soft-Disable)/mở khóa tài khoản khi thay đổi nhân sự; kiểm tra `AuditLog`; giám sát toàn bộ dữ liệu cư dân, tài chính và báo cáo. |
| **`ACCOUNTANT`** | Kế toán / Thủ quỹ BQT | Cấu hình khoản thu & đơn giá (`FeeType`), khởi tạo đợt quỹ tự nguyện, phát hành/chốt kỳ thu tháng, trực tiếp thu tiền (đủ/một phần), in biên lai, hủy phiếu sai sót có lý do, import & đối soát Điện–Nước–Internet (v2.0), xuất sổ Excel/CSV. |
| **`STAFF`** | Cán bộ hành chính / Quản lý cư dân | Quản lý danh mục căn hộ, hộ khẩu (thêm/sửa/tách hộ/đổi chủ hộ), nhân khẩu, lịch sử biến động, đăng ký/gia hạn/kết thúc tạm trú–tạm vắng, quản lý phương tiện gửi xe (v2.0), tra cứu công nợ cơ bản và xuất hồ sơ cho cơ quan chức năng. |

**Các bên liên quan gián tiếp (External Stakeholders):**
- **Cư dân chung cư BlueMoon:** Nhận thông báo công nợ minh bạch, biên lai thu tiền có mã hóa/mã biên lai duy nhất và có thể đối chiếu lịch sử đóng góp của hộ.
- **Cơ quan chức năng / Tổ dân phố:** Tiếp nhận gói trích xuất danh sách hộ khẩu, nhân khẩu, tạm trú/tạm vắng và sổ tổng hợp quỹ tự nguyện đúng biểu mẫu quy định.

---

## 5. Phạm vi Sản phẩm & Lộ trình Phát hành (Product Scope & Roadmap)

### 5.1. Trong phạm vi (In-Scope — 6 Phân hệ trên 15 Bảng CSDL)

| Lộ trình | Phân hệ | Tính năng cốt lõi | Bảng CSDL liên quan |
|---|---|---|---|
| **Sprint 1 (v1.0)** | **P1 — Xác thực, Tài khoản & Kiểm toán** | Dual-Token JWT (HttpOnly Cookie + `RefreshToken` SHA-256), Soft-Disable (`verifyActiveUser`), RBAC 3 vai trò, quản lý hồ sơ/đổi mật khẩu, `AuditLog` tự động. | `users`, `refresh_tokens`, `audit_logs` |
| **Sprint 1 (v1.0)** | **P2 — Căn hộ, Hộ khẩu & Nhân khẩu** | CRUD căn hộ (kiot/đế/nhà ở/penthouse), hộ khẩu, tách hộ, đổi chủ hộ, CRUD nhân khẩu (soft-delete), lịch sử biến động, tạm trú/tạm vắng, xuất gói dữ liệu cơ quan chức năng. | `apartments`, `households`, `residents`, `resident_histories`, `temporary_residences` |
| **Sprint 1 (v1.0)** | **P3 — Khoản thu & Định mức đơn giá** | Phí dịch vụ (2.500–16.500đ/m²), Phí quản lý (≥ 7.000đ/m²), các đợt quỹ đóng góp tự nguyện (`category = VOLUNTARY`); lưu snapshot `feeName`/`unitPrice` trên `InvoiceItem`. | `fee_types` |
| **Sprint 1 (v1.0)** | **P4 — Kỳ thu, Thu phí & Biên lai** | Phát hành kỳ thu hàng tháng chống trùng lặp, thu tiền đủ/một phần (Tiền mặt/Chuyển khoản) với `Idempotency-Key` + Transaction, tự động cập nhật `UNPAID → PARTIAL → PAID`, in biên lai, hủy phiếu có lý do & hoàn nguyên công nợ. | `billing_periods`, `invoices`, `invoice_items`, `payments` |
| **Sprint 1 (v1.0)** | **P5 — Tra cứu, Thống kê & Báo cáo** | Dashboard KPI + biểu đồ theo tháng/quỹ, tra cứu công nợ đa tiêu chí, xuất Excel (`.xlsx`) & CSV (`.csv`) cho bảng kê tháng và sổ quỹ tự nguyện chuẩn mẫu Hình 1-1. | Tổng hợp nhóm 2 & 3 |
| **Sprint 2 (v2.0)** | **P6 — Phương tiện gửi xe & Thu hộ Dịch vụ** | Quản lý phương tiện (biển số, xe máy 70.000đ/tháng, ô tô 1.200.000đ/tháng, ngừng gửi giữ lịch sử), tải file mẫu & Import/Preview/Commit cước Điện–Nước–Internet, đối soát thu hộ tách bạch doanh thu vận hành. | `vehicles`, `utility_bills` |

### 5.2. Ngoài phạm vi (Out-of-Scope)
- Cổng thanh toán trực tuyến tự động (VNPay/MoMo/QR ngân hàng thời gian thực) và ứng dụng di động riêng cho cư dân.
- Tích hợp trực tiếp API của cơ quan công an (VNeID) hoặc công tơ điện/nước IoT thời gian thực.
- Quản lý bảo trì kỹ thuật tòa nhà, đặt tiện ích bể bơi/BBQ hay diễn đàn phản ánh cư dân.

---

## 6. Kịch bản Tầm nhìn (Vision Scenarios — VIS-01 đến VIS-16)

| Mã | Phân hệ | Kịch bản sử dụng điển hình (Vision Scenario) |
|---|---|---|
| **VIS-01** | Auth & RBAC | `ADMIN` đăng nhập an toàn bằng Dual-Token Cookie, cấp tài khoản cho kế toán mới (`ACCOUNTANT`) và cán bộ mới (`STAFF`); thao tác tự động lưu vết vào `audit_logs`. |
| **VIS-02** | Bảo mật | Khi một nhân sự BQT nghỉ việc, `ADMIN` thực hiện Soft-Disable (`status = DISABLED`); toàn bộ `RefreshToken` bị thu hồi và Access Token cũ bị chặn ngay lập tức bởi `verifyActiveUser`. |
| **VIS-03** | Căn hộ & Hộ khẩu | `STAFF` tạo hồ sơ căn hộ `601` (tầng 6, 75.5m²), lập hộ khẩu `HK-601` và gán chủ hộ; trạng thái căn hộ tự động chuyển `VACANT → OCCUPIED`. |
| **VIS-04** | Tách hộ & Đổi chủ | Khi thành viên trưởng thành chuyển sang căn hộ khác trong tòa nhà, `STAFF` thao tác **Tách hộ** trong một giao dịch nguyên tử; hệ thống lập hộ mới, chuyển thành viên và tự ghi lịch sử biến động `SPLIT`. |
| **VIS-05** | Nhân khẩu | `STAFF` cập nhật thông tin hoặc đánh dấu chuyển đi cho một nhân khẩu (chặn nếu đang là chủ hộ chưa đổi chủ); mọi biến động được lưu vào `resident_histories`. |
| **VIS-06** | Tạm trú/Tạm vắng | `STAFF` khai báo tạm vắng có thời hạn cho cư dân đi công tác dài ngày; hệ thống tự đồng bộ `residencyStatus` và cho phép gia hạn/kết thúc khi cư dân quay về. |
| **VIS-07** | Cơ quan chức năng | Khi công an phường yêu cầu danh sách cư trú, `STAFF` nhấn xuất gói dữ liệu hộ khẩu – nhân khẩu – tạm trú/tạm vắng ra Excel/CSV chỉ trong vài giây. |
| **VIS-08** | Định mức phí | `ACCOUNTANT` điều chỉnh đơn giá Phí dịch vụ từ 5.000đ/m² lên 6.000đ/m²; thay đổi được ghi `AuditLog`, trong khi các hóa đơn kỳ trước vẫn giữ nguyên snapshot đơn giá cũ. |
| **VIS-09** | Kỳ thu tháng | Đầu tháng, `ACCOUNTANT` tạo kỳ thu `2026-10` và nhấn phát hành; hệ thống dùng `AreaBasedFeeStrategy` tính phí cho mọi hộ đang cư trú và chặn phát hành trùng kỳ. |
| **VIS-10** | Quỹ tự nguyện | Tổ dân phố phát động *Quỹ vì người nghèo* và *Quỹ vì biển đảo*; `ACCOUNTANT` tạo các `FeeType (VOLUNTARY)` và ghi nhận số tiền đóng góp linh hoạt theo từng hộ. |
| **VIS-11** | Thu phí & Chống trùng | Cư dân nộp một phần công nợ kỳ thu; `ACCOUNTANT` bấm xác nhận với `Idempotency-Key` chống bấm đúp, `InvoiceStatusObserver` tự động chuyển trạng thái hóa đơn từ `UNPAID` sang `PARTIAL` và xuất biên lai. |
| **VIS-12** | Hủy phiếu thu | Phát hiện ghi nhầm số tiền biên lai, `ACCOUNTANT` thực hiện hủy phiếu bắt buộc kèm lý do; hệ thống chuyển `Payment.status = VOIDED`, hoàn nguyên `paidAmount`/trạng thái hóa đơn và ghi `AuditLog`. |
| **VIS-13** | Dashboard & Sổ quỹ | `ADMIN` và `ACCOUNTANT` xem tỷ lệ hoàn thành kỳ thu trên Dashboard, lọc danh sách hộ còn nợ theo tầng và xuất **Sổ danh sách hộ góp quỹ tự nguyện** chuẩn mẫu Hình 1-1. |
| **VIS-14** | Phương tiện v2.0 | `STAFF` đăng ký 2 xe máy và 1 ô tô cho hộ `HK-601`; khi phát hành kỳ thu v2.0, `ParkingFeeStrategy` tự động cộng thêm `2 × 70.000 + 1 × 1.200.000 = 1.340.000đ`. |
| **VIS-15** | Thu hộ v2.0 | `ACCOUNTANT` tải file mẫu, upload bảng kê Điện–Nước–Internet, xem màn hình **Preview báo lỗi từng dòng**, sau đó Commit để nhập công nợ thu hộ cho các căn hộ. |
| **VIS-16** | Đối soát v2.0 | Cuối tháng, `ACCOUNTANT` mở thống kê v2.0 và xuất báo cáo đối soát thu hộ Điện–Nước–Internet tách bạch hoàn toàn với doanh thu quản lý/dịch vụ của BQT. |

---

## 7. Kiến trúc tổng thể & Rủi ro cần kiểm soát

### 7.1. Định hướng công nghệ & Thiết kế
- **Kiến trúc:** Client–Server RESTful SPA (**React + Vite + Tailwind** trên Vercel ↔ **Node.js + Express + Prisma ORM** trên Render ↔ **PostgreSQL** trên Supabase).
- **5 Design Patterns áp dụng thực tế:** `Singleton` (`PrismaService`, `DomainEventBus`), `MVC Architecture`, `Repository`, `Strategy` (`IFeeCalculationStrategy`, `IReportExportStrategy`), và `Observer` (`AuditLogObserver`, `InvoiceStatusObserver`).
- **Quy trình đảm bảo chất lượng:** Contract-First (`docs/api/openapi.yaml`), GitHub Actions CI tự động chạy Lint + Jest Unit Test + Vitest + Supertest Integration Test (trên PostgreSQL 15 service container) trước mọi Merge PR.

### 7.2. Rủi ro chính & Phương án giảm thiểu

| Rủi ro | Mức độ | Biện pháp giảm thiểu |
|---|---|---|
| Lệch hợp đồng JSON giữa Frontend và Backend khi làm song song | Cao | Khóa chuẩn `docs/api/openapi.yaml` (`camelCase`, response chuẩn `{ success, data, meta, error }`) kết hợp Supertest IT kiểm chứng tự động trên CI. |
| Lỗi tính toán công nợ / ghi trùng giao dịch thu tiền | Cao | Bọc mọi thao tác tài chính và tách hộ trong `prisma.$transaction`, bắt buộc `Idempotency-Key` duy nhất trên `payments`, viết Unit Test phủ đầy đủ các ca biên. |
| Lỗi Cookie cross-domain khi triển khai Vercel + Render | Trung bình | Cấu hình `app.set('trust proxy', 1)`, `SameSite=None; Secure; HttpOnly` ở production và whitelist chính xác domain Vercel trong `CORS_ORIGINS`. |
| Rò rỉ quyền truy cập khi tài khoản bị vô hiệu hóa | Cao | Áp dụng đồng thời Soft-Disable (`status = DISABLED`), thu hồi `RefreshToken` và middleware `verifyActiveUser` kiểm tra mọi request. |

---

## 8. Trạng thái Hoàn thiện & Liên kết Chứng cứ Phát hành (v1.0 + v2.0)

Tính đến **2026-12-22**, toàn bộ phạm vi v1.0 và v2.0 nêu trong tài liệu Tầm nhìn sản phẩm đã được hiện thực hóa và kiểm chứng đầy đủ trên repository:

| Hạng mục | Trạng thái | Tài liệu / Đường dẫn chứng cứ chính |
|---|---|---|
| **CSDL chuẩn hóa (15 bảng + 15 enums)** | Hoàn tất | `backend/prisma/schema.prisma`, `backend/prisma/migrations/` |
| **Backend REST API (59 APIs v1 + v2)** | Hoàn tất | `backend/src/routes/`, `docs/api/openapi.yaml`, `docs/api/bluemoon.postman_collection.json` |
| **5 Design Patterns & UML** | Hoàn tất | `docs/DESIGN_PATTERNS.md`, `docs/diagrams/{class-diagram,sequence-diagrams,component-diagram,deployment-diagram,erd,use-cases}.md` |
| **Kiểm thử tự động (Unit + Integration + FE)** | Hoàn tất | `backend/tests/unit/`, `backend/tests/integration/`, `frontend/src/__tests__/`, `tests/TEST_PLAN.md` |
| **CI/CD Pipeline (GitHub Actions)** | Hoàn tất | `.github/workflows/ci.yml` (`backend`, `backend-integration` PostgreSQL 15, `frontend`) |
| **Cấu hình Deploy Cloud (Render + Supabase + Vercel)** | Sẵn sàng Go-Live | `render.yaml`, `backend/.env.example`, `backend/src/lib/corsConfig.js`, `README.md` |
