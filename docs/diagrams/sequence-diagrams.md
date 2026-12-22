# BlueMoon Apartment Management System — Sequence Diagrams (6 Luồng chính)

- **Đầu mục Checklist:** Mục 6.4 — *Sequence Diagram (6 luồng nghiệp vụ bám sát Controller → Service → Repository → Prisma)*
- **Phụ trách:** Thành viên 3 (BE Dev 3 — Lõi Tài chính & Thu phí) phối hợp TV1, TV2
- **Tài liệu liên quan:** [DESIGN_PATTERNS.md](../DESIGN_PATTERNS.md) · [Class Diagram](./class-diagram.md) · [Activity Diagrams](./activity-diagrams.md) · [SRS](../SRS.md)

---

## 1. Đăng nhập Dual-Token & Làm mới phiên (`POST /api/auth/login`, `POST /api/auth/refresh`)

```mermaid
sequenceDiagram
    actor User as Thành viên BQT
    participant FE as Frontend SPA (apiClient)
    participant Route as auth.routes + authLimiter
    participant Ctrl as AuthController
    participant Svc as AuthService
    participant UserRepo as PrismaUserRepository
    participant TokenRepo as PrismaRefreshTokenRepository
    participant DB as PostgreSQL

    User->>FE: Nhập username & password
    FE->>Route: POST /api/auth/login
    Route->>Ctrl: validateRequest -> login()
    Ctrl->>Svc: login({ username, password })
    Svc->>UserRepo: findByUsername(username)
    UserRepo->>DB: SELECT * FROM users WHERE username = ?
    DB-->>UserRepo: User record
    UserRepo-->>Svc: user
    Svc->>Svc: bcrypt.compare(password, passwordHash) & check status === 'ACTIVE'
    Svc->>TokenRepo: create({ userId, tokenHash: SHA-256(refresh), expiresAt })
    TokenRepo->>DB: INSERT INTO refresh_tokens
    Svc-->>Ctrl: { user, accessToken, refreshToken }
    Ctrl->>Ctrl: setAuthCookies(res, HttpOnly Cookies)
    Ctrl-->>FE: 200 { success: true, data: { user } }

    Note over FE,DB: Khi Access Token hết hạn (401)
    FE->>Route: POST /api/auth/refresh (Cookie refreshToken)
    Route->>Ctrl: refresh()
    Ctrl->>Svc: refresh(rawRefreshToken)
    Svc->>TokenRepo: findByTokenHash(SHA-256)
    TokenRepo->>DB: SELECT refresh_tokens JOIN users
    alt Token đã bị thu hồi (Reuse Detection)
        Svc->>TokenRepo: revokeAllByUserId(userId)
        Svc-->>Ctrl: throw 401 TOKEN_REUSE_DETECTED
        Ctrl->>Ctrl: clearAuthCookies(res)
        Ctrl-->>FE: 401 Unauthorized
    else Token hợp lệ & ACTIVE
        Svc->>TokenRepo: Rotate token trong $transaction (revoke cũ, tạo mới)
        Svc-->>Ctrl: { user, accessToken, refreshToken }
        Ctrl->>Ctrl: setAuthCookies(res)
        Ctrl-->>FE: 200 { success: true, data: { user } }
    end
```

---

## 2. Soft-Disable tài khoản BQT & Chặn Access Token cũ (`PATCH /api/users/:id/status`)

```mermaid
sequenceDiagram
    actor Admin as ADMIN
    participant Route as user.routes + authMiddleware
    participant Ctrl as UserController
    participant Svc as UserService
    participant Repo as PrismaUserRepository
    participant Bus as DomainEventBus (Singleton)
    participant Audit as AuditLogObserver
    participant DB as PostgreSQL

    Admin->>Route: PATCH /api/users/:id/status { status: "DISABLED" }
    Route->>Route: authenticate -> verifyActiveUser -> requireRole("ADMIN")
    Route->>Ctrl: validateRequest -> updateUserStatus()
    Ctrl->>Svc: updateUserStatus(actorUserId, targetUserId, "DISABLED")
    Svc->>Repo: findById(targetUserId)
    Repo->>DB: SELECT * FROM users WHERE id = ?
    Svc->>Repo: updateStatusAndRevokeTokens(targetUserId, "DISABLED")
    Repo->>DB: $transaction: UPDATE users SET status='DISABLED'; UPDATE refresh_tokens SET is_revoked=true
    Svc->>Bus: publish(ACCOUNT_STATUS_CHANGED, "User", payload, { entityId, actorUserId })
    Bus->>Audit: handle(event)
    Audit->>DB: INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, detail)
    Svc-->>Ctrl: publicUser
    Ctrl-->>Admin: 200 { success: true, data: { user } }

    Note over Admin,DB: Request tiếp theo bằng Access Token cũ của user bị khóa
    Admin->>Route: GET /api/... (Bearer/Cookie Access Token cũ)
    Route->>Repo: verifyActiveUser -> findById(req.user.sub)
    Repo->>DB: SELECT status, role, passwordChangedAt FROM users
    DB-->>Repo: { status: "DISABLED" }
    Route-->>Admin: 401 ACCOUNT_DISABLED
```

---

## 3. Phát hành Kỳ thu tháng & Snapshot hóa đơn (`POST /api/billing-periods/:id/generate`)

```mermaid
sequenceDiagram
    actor Acc as ACCOUNTANT / ADMIN
    participant Route as billingPeriod.routes
    participant Ctrl as BillingPeriodController
    participant Svc as BillingPeriodService
    participant PeriodRepo as PrismaBillingPeriodRepository
    participant FeeRepo as PrismaFeeRepository
    participant InvRepo as PrismaInvoiceRepository
    participant Calc as FeeCalculator (Strategy)
    participant Bus as DomainEventBus
    participant Audit as AuditLogObserver
    participant DB as PostgreSQL

    Acc->>Route: POST /api/billing-periods/:id/generate
    Route->>Route: authenticate -> verifyActiveUser -> requireRole("ADMIN","ACCOUNTANT")
    Route->>Ctrl: validateRequest -> generateInvoices()
    Ctrl->>Svc: generateInvoices(periodId, body, actorUserId)
    Svc->>PeriodRepo: findById(periodId)
    PeriodRepo->>DB: SELECT * FROM billing_periods
    alt Kỳ thu đã CLOSED
        Svc-->>Acc: 409 BILLING_PERIOD_CLOSED
    else Kỳ thu OPEN
        Svc->>FeeRepo: findActiveByCategory("MANDATORY")
        Svc->>InvRepo: findActiveHouseholdsWithApartment()
        Svc->>InvRepo: findExistingHouseholdIdsByPeriod(periodId)
        alt Đã phát hành & skipExisting=false
            Svc-->>Acc: 409 DUPLICATE_PERIOD_GENERATION
        else Hợp lệ
            loop Từng hộ gia đình & khoản thu
                Svc->>Calc: calculateByMethod("BY_AREA", { areaSqm, unitPrice })
                Calc-->>Svc: amount (VND nguyên đồng)
            end
            Svc->>InvRepo: createInvoicesWithItemsTransaction(invoicePayloads)
            InvRepo->>DB: $transaction: INSERT invoices + invoice_items (snapshot feeName, unitPrice)
            Svc->>Bus: publish(BILLING_PERIOD_PUBLISHED, "BillingPeriod", summary)
            Bus->>Audit: handle(event) -> INSERT audit_logs
            Svc-->>Ctrl: { billingPeriod, generatedCount, invoices }
            Ctrl-->>Acc: 201 { success: true, data }
        end
    end
```

---

## 4. Ghi nhận Thu phí, Idempotency-Key & Observer (`POST /api/payments`)

```mermaid
sequenceDiagram
    actor Acc as ACCOUNTANT / ADMIN
    participant FE as usePaymentSubmission (FE)
    participant Route as payment.routes
    participant Ctrl as PaymentController
    participant Svc as PaymentService
    participant PayRepo as PrismaPaymentRepository
    participant Bus as DomainEventBus
    participant InvObs as InvoiceStatusObserver
    participant Audit as AuditLogObserver
    participant DB as PostgreSQL

    Acc->>FE: Bấm xác nhận thu tiền (gửi kèm Idempotency-Key)
    FE->>Route: POST /api/payments (Header: Idempotency-Key)
    Route->>Route: authenticate -> verifyActiveUser -> requireRole("ADMIN","ACCOUNTANT")
    Route->>Ctrl: validateRequest (XOR invoiceId/feeTypeId) -> createPayment()
    Ctrl->>Svc: createPayment(body, idempotencyKey, actorUserId)
    Svc->>PayRepo: findByIdempotencyKey(effectiveKey)
    alt Trùng key & trùng payload (Replay)
        Svc-->>Ctrl: { payment, idempotentReplay: true }
        Ctrl-->>FE: 200 { success: true, data }
    else Trùng key & khác payload
        Svc-->>FE: 409 IDEMPOTENCY_KEY_CONFLICT
    else Giao dịch mới
        Svc->>PayRepo: runInTransaction(async (tx) => ...)
        PayRepo->>DB: BEGIN TRANSACTION
        Svc->>DB: tx.invoice.findUnique (check household match & remaining >= amount)
        Svc->>PayRepo: createPayment(data, tx)
        PayRepo->>DB: INSERT INTO payments (status='COMPLETED')
        Svc->>Bus: publish(PAYMENT_RECORDED, "Payment", payloadWithNonEnumerableTx)
        par Fan-out Observers
            Bus->>InvObs: handle(event) -> update tx.invoice (UNPAID->PARTIAL->PAID)
            InvObs->>DB: UPDATE invoices SET paid_amount=?, status=?
        and
            Bus->>Audit: handle(event) -> JSON detail không chứa tx
            Audit->>DB: INSERT INTO audit_logs
        end
        PayRepo->>DB: COMMIT TRANSACTION
        Svc-->>Ctrl: { payment, idempotentReplay: false }
        Ctrl-->>FE: 201 { success: true, data }
    end
```

---

## 5. Hủy phiếu thu sai sót & Hoàn nguyên công nợ (`POST /api/payments/:id/void`)

```mermaid
sequenceDiagram
    actor Acc as ACCOUNTANT / ADMIN
    participant Route as payment.routes
    participant Ctrl as PaymentController
    participant Svc as PaymentService
    participant PayRepo as PrismaPaymentRepository
    participant Bus as DomainEventBus
    participant InvObs as InvoiceStatusObserver
    participant Audit as AuditLogObserver
    participant DB as PostgreSQL

    Acc->>Route: POST /api/payments/:id/void { voidReason }
    Route->>Route: authenticate -> verifyActiveUser -> requireRole("ADMIN","ACCOUNTANT")
    Route->>Ctrl: validateRequest -> voidPayment()
    Ctrl->>Svc: voidPayment(paymentId, voidReason, actorUserId)
    Svc->>PayRepo: findById(paymentId)
    alt Phiếu không tồn tại
        Svc-->>Acc: 404 NOT_FOUND
    else Đã hủy trước đó
        Svc-->>Acc: 409 PAYMENT_ALREADY_VOIDED
    else Phiếu đang COMPLETED
        Svc->>PayRepo: runInTransaction(async (tx) => ...)
        PayRepo->>DB: BEGIN TRANSACTION
        Svc->>PayRepo: voidPayment(id, voidReason, now, tx)
        PayRepo->>DB: UPDATE payments SET status='VOIDED', void_reason=?, voided_at=?
        Svc->>Bus: publish(PAYMENT_VOIDED, "Payment", payloadWithNonEnumerableTx)
        par Fan-out Observers
            Bus->>InvObs: handle(event) -> trừ paidAmount, cập nhật PAID->PARTIAL->UNPAID
            InvObs->>DB: UPDATE invoices SET paid_amount=?, status=?
        and
            Bus->>Audit: handle(event) -> ghi voidReason vào detail
            Audit->>DB: INSERT INTO audit_logs
        end
        PayRepo->>DB: COMMIT TRANSACTION
        Svc-->>Ctrl: { payment: voidedPayment }
        Ctrl-->>Acc: 200 { success: true, data }
    end
```

---

## 6. v2.0 Tính phí gửi xe & Import bảng kê Điện–Nước–Internet

### 6.1. Tính phí gửi xe gộp kỳ thu (`POST /api/billing-periods/:id/calculate-parking`)

```mermaid
sequenceDiagram
    actor Acc as ACCOUNTANT / ADMIN
    participant Ctrl as BillingPeriodController
    participant Svc as BillingPeriodService
    participant Strat as ParkingFeeStrategy
    participant InvRepo as PrismaInvoiceRepository
    participant Bus as DomainEventBus
    participant DB as PostgreSQL

    Acc->>Ctrl: POST /api/billing-periods/:id/calculate-parking { proRata }
    Ctrl->>Svc: calculateParkingFees(periodId, body, actorUserId)
    Svc->>DB: Kiểm tra BillingPeriod (OPEN) & FeeType PARKING_*
    Svc->>InvRepo: findActiveHouseholdsWithVehicles()
    loop Từng hộ khẩu
        Svc->>Strat: isVehicleBillableForPeriod(vehicle, year, month)
        Svc->>Strat: calculate({ vehicles, year, month, prices, proRata })
        Strat-->>Svc: amount (70k/xe máy, 1.2M/ô tô)
    end
    Svc->>InvRepo: upsertInvoiceItemsByCategoryTransaction(period, entries, "PARKING")
    InvRepo->>DB: $transaction: xóa item PARKING cũ, tạo mới, tính lại totalAmount & status
    Svc->>Bus: publish(BILLING_PERIOD_PUBLISHED, action: "PARKING_FEES_CALCULATED")
    Svc-->>Ctrl: { billingPeriod, summary, invoices }
    Ctrl-->>Acc: 200 { success: true, data }
```

### 6.2. Preview & Commit Thu hộ Điện–Nước–Internet (`POST /api/utilities/import/{preview,commit}`)

```mermaid
sequenceDiagram
    actor Acc as ACCOUNTANT / ADMIN
    participant MW as multipartParser
    participant Ctrl as UtilityController
    participant Svc as UtilityService
    participant Strat as UtilityImportFeeStrategy
    participant UtilRepo as PrismaUtilityBillRepository
    participant Bus as DomainEventBus
    participant DB as PostgreSQL

    Acc->>MW: POST /api/utilities/import/preview (file .xlsx/.csv + billingPeriodId)
    MW->>Ctrl: Parse multipart -> req.uploadedFile + req.body
    Ctrl->>Svc: previewImport(input)
    Svc->>Svc: parseExcelBufferRows / parseCsvRows
    Svc->>UtilRepo: findApartmentsByCodes(codes)
    Svc->>UtilRepo: findExistingKeysByPeriod(billingPeriodId)
    loop Từng dòng bảng kê
        Svc->>Strat: calculate({ utilityType, oldIndex, newIndex, amount })
        Note over Svc: Gom lỗi từng dòng (mã căn hộ, loại DV, chỉ số mới < cũ, trùng file/DB)
    end
    Svc-->>Ctrl: { totalRows, validCount, errorCount, validRows, errors, rows }
    Ctrl-->>Acc: 200 Preview kết quả

    Acc->>Ctrl: POST /api/utilities/import/commit { billingPeriodId, rows, skipDuplicates }
    Ctrl->>Svc: commitImport(body, actorUserId)
    Svc->>Svc: Kiểm tra lại kỳ thu OPEN & validate dòng dữ liệu
    Svc->>UtilRepo: commitUtilityBillsTransaction(period, records, feeTypesByCode)
    UtilRepo->>DB: $transaction: INSERT utility_bills (BILLED/IMPORTED) + gộp InvoiceItem snapshot
    Svc->>Bus: publish(BILLING_PERIOD_PUBLISHED, action: "UTILITY_BILLS_COMMITTED")
    Svc-->>Ctrl: { committedCount, skippedDuplicates, affectedInvoices, totalUtilityAmount }
    Ctrl-->>Acc: 201 { success: true, data }
```
