# SƠ ĐỒ HOẠT ĐỘNG (ACTIVITY DIAGRAMS) — HỆ THỐNG BLUEMOON

| Thuộc tính | Thông tin |
|---|---|
| **Người chủ trì (Owner)** | **TV5** — Frontend Dev 2 (Cư dân, Thống kê & v2 UI) |
| **Phối hợp** | **TV3** (BE Lõi Tài chính & Thu phí) |
| **Phạm vi** | **6 Sơ đồ Activity dạng Swimlane** bao phủ 4 luồng lõi v1.0 & 2 luồng v2.0 (Import thu hộ & Đối soát tách bạch doanh thu BQT) |
| **Tài liệu tham chiếu** | `docs/SRS.md`, `docs/PRODUCT_BACKLOG.md`, `docs/diagrams/erd.md` |

---

## 1. Activity Diagram 1 — Xác thực Dual-Token, Phân quyền RBAC & Soft-Disable

Mô tả luồng đăng nhập, kiểm tra giới hạn tốc độ (`express-rate-limit`), cấp Dual-Token trong HttpOnly Cookie, kiểm tra `verifyActiveUser` (chặn tài khoản `DISABLED` và phiên cũ sau đổi mật khẩu) và kiểm tra vai trò RBAC (`requireRole`).

```mermaid
flowchart TD
    subgraph User["Người dùng BQT"]
        U1(["Bắt đầu"]) --> U2["Nhập username và password tại LoginPage"]
        U3["Xem thông báo lỗi đăng nhập"]
        U4["Truy cập chức năng nghiệp vụ theo vai trò"]
        U5(["Bị chuyển về trang đăng nhập"])
    end

    subgraph FE["Frontend React"]
        F1["Gửi POST /api/auth/login kèm withCredentials"]
        F2["Lưu thông tin user vào AuthContext và điều hướng"]
        F3["Gửi request nghiệp vụ kèm Cookie"]
        F4["Interceptor nhận 401 -> gọi POST /api/auth/refresh"]
    end

    subgraph BE["Backend Express & Middleware"]
        B1{"Vượt quá rate-limit?"}
        B2["Kiểm tra bcryptjs password"]
        B3{"Hợp lệ và status = ACTIVE?"}
        B4["Sinh Access + Refresh Token, set HttpOnly Secure Cookie"]
        B5["Middleware authenticate + verifyActiveUser"]
        B6{"User ACTIVE và token sau passwordChangedAt?"}
        B7{"requireRole cho phép?"}
        B8["Thực thi Controller -> Service"]
        B9{"Refresh Token hợp lệ và isRevoked = false?"}
    end

    subgraph DB["PostgreSQL"]
        D1[("Lưu SHA-256 tokenHash vào refresh_tokens")]
        D2[("Đọc users & refresh_tokens")]
        D3[("Ghi AuditLog nếu cần")]
    end

    U2 --> F1 --> B1
    B1 -- "Có (429)" --> U3
    B1 -- "Không" --> B2 --> B3
    B3 -- "Không (401)" --> U3
    B3 -- "Có" --> B4 --> D1 --> F2 --> U4
    U4 --> F3 --> B5 --> D2 --> B6
    B6 -- "Tài khoản DISABLED / Token cũ (401)" --> F4 --> B9
    B9 -- "Không hợp lệ" --> U5
    B9 -- "Hợp lệ" --> B4
    B6 -- "Hợp lệ" --> B7
    B7 -- "Không đủ quyền (403)" --> U3
    B7 -- "Hợp lệ" --> B8 --> D3
```

---

## 2. Activity Diagram 2 — Quản lý Biến động Nhân khẩu (Tách hộ & Đổi chủ hộ)

Mô tả luồng nghiệp vụ tách hộ (`POST /api/households/:id/split`) và đổi chủ hộ (`PATCH /api/households/:id/change-head`) bọc trong `prisma.$transaction`, đảm bảo toàn vẹn trạng thái căn hộ (`OCCUPIED`/`VACANT`), ghi `ResidentHistory` và phát sự kiện `RESIDENCY_CHANGED`.

```mermaid
flowchart TD
    subgraph Staff["Cán bộ STAFF / ADMIN"]
        S1(["Bắt đầu tại HouseholdDetailPage"]) --> S2{"Chọn nghiệp vụ?"}
        S3["Chọn thành viên tách, chủ hộ mới và căn hộ đích"]
        S4["Chọn nhân khẩu ACTIVE làm chủ hộ mới"]
        S5["Xem thông báo lỗi ràng buộc nghiệp vụ"]
        S6(["Xem hồ sơ hộ khẩu đã cập nhật"])
    end

    subgraph FE["Frontend React"]
        F1["Validate form tách hộ và gửi POST /households/:id/split"]
        F2["Validate form đổi chủ hộ và gửi PATCH /households/:id/change-head"]
        F3["Hiển thị Toast và tải lại chi tiết hộ"]
    end

    subgraph BE["Backend HouseholdService"]
        B1["Kiểm tra RBAC (ADMIN hoặc STAFF)"]
        B2{"Tách hết thành viên hoặc mang theo chủ hộ cũ?"}
        B3{"Nhân khẩu mới thuộc hộ và isActive = true?"}
        B4["Bắt đầu prisma.$transaction"]
        B5["Tạo Household mới, chuyển residentIds, đặt Apartment đích = OCCUPIED"]
        B6["Cập nhật headResidentId và relationshipToHead"]
        B7["Ghi ResidentHistory (SPLIT hoặc CHANGE_HEAD)"]
        B8["DomainEventBus phát RESIDENCY_CHANGED"]
    end

    subgraph DB["PostgreSQL & Observer"]
        D1[("Commit Transaction 15 bảng")]
        D2[("AuditLogObserver ghi bảng audit_logs")]
    end

    S2 -- "Tách hộ" --> S3 --> F1 --> B1 --> B2
    B2 -- "Vi phạm (400/409)" --> S5
    B2 -- "Hợp lệ" --> B4 --> B5 --> B7 --> D1

    S2 -- "Đổi chủ hộ" --> S4 --> F2 --> B1 --> B3
    B3 -- "Không hợp lệ (409)" --> S5
    B3 -- "Hợp lệ" --> B4 --> B6 --> B7 --> D1

    D1 --> B8 --> D2 --> F3 --> S6
```

---

## 3. Activity Diagram 3 — Cấu hình Đơn giá & Phát hành Kỳ thu tháng

Mô tả luồng `ACCOUNTANT` tạo kỳ thu tháng (`POST /api/billing-periods`) và phát hành hóa đơn tự động (`POST /api/billing-periods/:id/generate`) áp dụng `IFeeCalculationStrategy` và lưu snapshot `feeName`, `unitPrice` lên `InvoiceItem`.

```mermaid
flowchart TD
    subgraph Acc["Kế toán ACCOUNTANT / ADMIN"]
        A1(["Bắt đầu"]) --> A2["Kiểm tra bảng khoản thu FeeType và đơn giá"]
        A3["Tạo kỳ thu mới (tháng, năm, hạn đóng)"]
        A4["Nhấn Phát hành hóa đơn kỳ thu"]
        A5["Xem cảnh báo trùng kỳ hoặc kỳ đã CLOSED"]
        A6(["Xem danh sách hóa đơn UNPAID vừa sinh"])
    end

    subgraph FE["Frontend React"]
        F1["Gửi POST /api/billing-periods"]
        F2["Gửi POST /api/billing-periods/:id/generate"]
        F3["Cập nhật BillingPeriodDetailPage"]
    end

    subgraph BE["Backend BillingService & Strategy"]
        B1{"Trùng (year, month)?"}
        B2{"Kỳ thu đang status = OPEN?"}
        B3["Lấy danh sách hộ ACTIVE và FeeType đang isActive"]
        B4["FeeCalculator chọn Strategy: AreaBasedFeeStrategy / ParkingFeeStrategy"]
        B5["Tính số tiền từng khoản mục và tạo snapshot feeName, unitPrice"]
        B6["Bọc prisma.$transaction chống trùng (billingPeriodId, householdId)"]
        B7["DomainEventBus phát BILLING_PERIOD_PUBLISHED"]
    end

    subgraph DB["PostgreSQL & Observer"]
        D1[("Lưu billing_periods")]
        D2[("Lưu invoices và invoice_items")]
        D3[("AuditLogObserver ghi bảng audit_logs")]
    end

    A2 --> A3 --> F1 --> B1
    B1 -- "Trùng (409)" --> A5
    B1 -- "Hợp lệ" --> D1 --> A4 --> F2 --> B2
    B2 -- "Đã CLOSED (409)" --> A5
    B2 -- "OPEN" --> B3 --> B4 --> B5 --> B6 --> D2 --> B7 --> D3 --> F3 --> A6
```

---

## 4. Activity Diagram 4 — Thu phí ACID (Idempotency) & Hủy phiếu thu sai sót

Mô tả 2 luồng tài chính trọng yếu: (a) Thu tiền theo nguyên tắc **XOR** (`invoiceId` hoặc `feeTypeId` quỹ tự nguyện) kèm `Idempotency-Key`, và (b) Hủy phiếu thu sai sót (`POST /api/payments/:id/void`) bắt buộc nhập `voidReason`, kích hoạt `InvoiceStatusObserver` hoàn nguyên công nợ.

```mermaid
flowchart TD
    subgraph Acc["Kế toán ACCOUNTANT"]
        A1(["Bắt đầu"]) --> A2{"Chọn thao tác?"}
        A3["Tìm hộ, chọn hóa đơn nợ hoặc quỹ tự nguyện, nhập số tiền và hình thức"]
        A4["Chọn phiếu thu COMPLETED và nhập lý do hủy voidReason"]
        A5["Xem lỗi trùng giao dịch hoặc số tiền vượt nợ"]
        A6(["In biên lai hoặc xem trạng thái đã hủy"])
    end

    subgraph FE["Frontend React"]
        F1["Sinh UUID Idempotency-Key và gửi POST /api/payments"]
        F2["Gửi POST /api/payments/:id/void kèm voidReason"]
        F3["Mở ReceiptPrintPage hoặc cập nhật VoidPaymentPage"]
    end

    subgraph BE["Backend PaymentService & Observers"]
        B1{"Thỏa XOR (invoiceId hoặc feeTypeId) và số tiền hợp lệ?"}
        B2{"Idempotency-Key đã tồn tại?"}
        B3["Trong prisma.$transaction: tạo Payment status = COMPLETED"]
        B4["Phát PAYMENT_RECORDED -> InvoiceStatusObserver cập nhật UNPAID/PARTIAL/PAID"]
        B5{"Phiếu đang COMPLETED và voidReason khác rỗng?"}
        B6["Trong prisma.$transaction: đổi status = VOIDED, set voidedAt"]
        B7["Phát PAYMENT_VOIDED -> InvoiceStatusObserver hoàn nguyên paidAmount"]
        B8["AuditLogObserver ghi vết giao dịch"]
    end

    subgraph DB["PostgreSQL"]
        D1[("Cập nhật payments & invoices")]
        D2[("Lưu audit_logs")]
    end

    A2 -- "Thu phí" --> A3 --> F1 --> B2
    B2 -- "Đã tồn tại (409 / trả kết quả cũ)" --> A5
    B2 -- "Mới" --> B1
    B1 -- "Không hợp lệ (400)" --> A5
    B1 -- "Hợp lệ" --> B3 --> B4 --> D1 --> B8 --> D2 --> F3 --> A6

    A2 -- "Hủy phiếu" --> A4 --> F2 --> B5
    B5 -- "Không hợp lệ (400/409)" --> A5
    B5 -- "Hợp lệ" --> B6 --> B7 --> D1
```

---

## 5. Activity Diagram 5 — Import & Đối soát Bảng kê Thu hộ Điện–Nước–Internet (v2.0)

Mô tả luồng nghiệp vụ v2.0 trên `UtilityImportPage.jsx`: tải file mẫu, upload lên bước **Preview** kiểm tra lỗi từng dòng trước khi **Commit** vào bảng `utility_bills` và gộp vào hóa đơn qua `UtilityImportFeeStrategy`.

```mermaid
flowchart TD
    subgraph Acc["Kế toán ACCOUNTANT"]
        A1(["Bắt đầu tại UtilityImportPage"]) --> A2["Tải file Excel/CSV mẫu (GET /api/utilities/template)"]
        A3["Điền chỉ số cũ/mới, số tiền và kéo-thả upload file"]
        A4["Xem bảng Preview: rà soát các dòng tô đỏ lỗi chi tiết"]
        A5["Sửa lại file và upload lại"]
        A6["Nhấn Xác nhận phát hành (Commit)"]
        A7(["Chuyển sang UtilityReconciliationPage đối soát"])
    end

    subgraph FE["Frontend React"]
        F1["Gửi multipart file lên POST /api/utilities/import/preview"]
        F2["Hiển thị bảng Preview: tổng số dòng, dòng hợp lệ, dòng lỗi"]
        F3["Gửi danh sách dòng hợp lệ lên POST /api/utilities/import/commit"]
    end

    subgraph BE["Backend UtilityImportService"]
        B1["Parse Excel/CSV từng dòng"]
        B2["Kiểm tra mã căn hộ, newIndex >= oldIndex, amount >= 0, không trùng (period, apartment, type)"]
        B3{"Có dòng lỗi?"}
        B4{"Kỳ thu đang OPEN?"}
        B5["Trong prisma.$transaction: lưu utility_bills và gọi UtilityImportFeeStrategy"]
        B6["Gộp khoản mục UTILITY vào Invoice và cập nhật trạng thái UtilityBill"]
        B7["AuditLogObserver ghi vết import thu hộ"]
    end

    subgraph DB["PostgreSQL"]
        D1[("Kiểm tra apartments & utility_bills")]
        D2[("Lưu utility_bills, invoice_items, invoices & audit_logs")]
    end

    A2 --> A3 --> F1 --> B1 --> B2 --> D1 --> B3
    B3 -- "Có lỗi" --> F2 --> A4 --> A5 --> A3
    B3 -- "0 lỗi" --> F2 --> A6 --> F3 --> B4
    B4 -- "Đã CLOSED (409)" --> A4
    B4 -- "OPEN" --> B5 --> B6 --> B7 --> D2 --> A7
```

---

## 6. Activity Diagram 6 — Thống kê & Đối soát Thu hộ Điện–Nước–Internet tách bạch Doanh thu BQT (v2.0)

Mô tả luồng nghiệp vụ v2.0 trên `UtilityReconciliationPage.jsx`: lọc theo kỳ thu (`GET /api/billing-periods`), truy vấn tổng hợp tách bạch doanh thu gửi xe của BQT và tiền thu hộ Điện–Nước–Internet (`GET /api/stats/v2-summary`), tách riêng trạng thái lỗi/rỗng và xuất bảng đối soát `.xlsx`/`.csv` (`GET /api/reports/export/utilities`).

```mermaid
flowchart TD
    subgraph Acc["Kế toán ACCOUNTANT / ADMIN"]
        A1(["Bắt đầu tại UtilityReconciliationPage"]) --> A2["Chọn kỳ thu tháng hoặc Tất cả kỳ thu"]
        A3["Xem khối Doanh thu BQT (Phí gửi xe) tách biệt khối Thu hộ (Điện–Nước–Internet)"]
        A4["Xem thông báo lỗi tải số liệu và nhấn Thử lại"]
        A5["Xem EmptyState và điều hướng sang Import bảng kê"]
        A6["Chọn định dạng (.xlsx / .csv) và nhấn Xuất bảng đối soát"]
        A7(["Nhận file bảng đối soát thu hộ"])
    end

    subgraph FE["Frontend React"]
        F1["Tải danh sách kỳ thu phân trang & gọi GET /api/stats/v2-summary"]
        F2["Áp dụng requestIdRef loại bỏ phản hồi cũ đến muộn"]
        F3["Hiển thị KPI gửi xe, bảng phân loại Điện/Nước/Internet & IMPORTED/BILLED/PAID"]
        F4["Gửi GET /api/reports/export/utilities?billingPeriodId&format"]
    end

    subgraph BE["Backend Stats & Export Strategy"]
        B1["Kiểm tra RBAC (ADMIN hoặc ACCOUNTANT)"]
        B2["Tổng hợp Vehicle đang gửi & InvoiceItem (PARKING): totalDue, totalCollected, totalOutstanding"]
        B3["Tổng hợp UtilityBill theo loại (ELECTRICITY/WATER/INTERNET) và trạng thái (IMPORTED/BILLED/PAID)"]
        B4{"Có dữ liệu thống kê?"}
        B5["IReportExportStrategy: chọn ExcelExportStrategy (.xlsx) hoặc CsvExportStrategy (.csv UTF-8 BOM)"]
        B6["Trả file stream kèm Content-Disposition"]
    end

    subgraph DB["PostgreSQL"]
        D1[("Đọc vehicles, invoices, invoice_items")]
        D2[("Đọc utility_bills, apartments, billing_periods")]
    end

    A2 --> F1 --> B1 --> B2 --> D1
    B1 --> B3 --> D2
    D1 --> F2
    D2 --> F2
    F2 -- "Lỗi API" --> A4 --> F1
    F2 -- "Thành công" --> B4
    B4 -- "Không có dữ liệu" --> A5
    B4 -- "Có dữ liệu" --> F3 --> A3 --> A6 --> F4 --> B5 --> D2 --> B6 --> A7
```
