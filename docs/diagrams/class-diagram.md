# BlueMoon Apartment Management System — Class Diagram

- **Đầu mục Checklist:** Mục 6.3 — *Class Diagram (5 Design Patterns + Domain Models)*
- **Phụ trách:** Thành viên 3 (BE Dev 3 — Lõi Tài chính & Thu phí) phối hợp TV1, TV2
- **Tài liệu liên quan:** [DESIGN_PATTERNS.md](../DESIGN_PATTERNS.md) · [Sequence Diagrams](./sequence-diagrams.md) · [Database ERD](./erd.md) · [Component Diagram](./component-diagram.md)

---

## 1. Sơ đồ lớp Design Patterns lõi (Singleton, Observer & Strategy)

```mermaid
classDiagram
    direction TB

    class PrismaService {
        <<Singleton>>
        -static PrismaClient instance
        +static getInstance() PrismaClient
        +static disconnect() Promise~void~
    }

    class DomainEventBus {
        <<Singleton + Subject>>
        -static DomainEventBus instance
        -Array observers
        +static getInstance() DomainEventBus
        +subscribe(observer) boolean
        +getObservers() Array
        +clearObservers() void
        +publish(type, entityType, payload, options) Promise~Object~
    }

    class DOMAIN_EVENTS {
        <<enumeration>>
        ACCOUNT_CREATED
        ACCOUNT_ROLE_UPDATED
        ACCOUNT_STATUS_CHANGED
        PASSWORD_CHANGED
        RESIDENCY_CHANGED
        HOUSEHOLD_SPLIT
        FEE_PRICE_UPDATED
        BILLING_PERIOD_PUBLISHED
        PAYMENT_RECORDED
        PAYMENT_VOIDED
    }

    class IDomainObserver {
        <<interface>>
        +supports(eventType) boolean
        +handle(event) Promise~any~
    }

    class AuditLogObserver {
        -PrismaClient prisma
        +supports() boolean
        +handle(event) Promise~Object~
    }

    class InvoiceStatusObserver {
        -PrismaClient prisma
        +supports(eventType) boolean
        +static resolveStatus(totalAmount, paidAmount) InvoiceStatus
        +handle(event) Promise~Object~
    }

    class IFeeCalculationStrategy {
        <<abstract>>
        +calculate(context) number
        +getMethod() string
    }

    class FeeCalculator {
        -IFeeCalculationStrategy strategy
        -Map~string, IFeeCalculationStrategy~ strategies
        +setStrategy(strategy) FeeCalculator
        +registerStrategy(method, strategy) FeeCalculator
        +getStrategy(method) IFeeCalculationStrategy
        +calculate(context) number
        +calculateByMethod(method, context) number
    }

    class AreaBasedFeeStrategy {
        +getMethod() string
        +validateUnitPrice(feeCode, unitPrice) boolean
        +calculate(context) number
    }

    class VoluntaryFeeStrategy {
        +getMethod() string
        +calculate(context) number
    }

    class ParkingFeeStrategy {
        +getMethod() string
        +resolveUnitPrice(vehicleType, overrideUnitPrice) number
        +isVehicleBillableForPeriod(vehicle, year, month) boolean
        +calculateProratedAmount(vehicle, unitPrice, year, month) number
        +calculate(context) number
    }

    class UtilityImportFeeStrategy {
        +getMethod() string
        +calculate(context) number
    }

    DomainEventBus o--> IDomainObserver : notifies
    DomainEventBus ..> DOMAIN_EVENTS : dispatches
    AuditLogObserver ..|> IDomainObserver
    InvoiceStatusObserver ..|> IDomainObserver
    AuditLogObserver --> PrismaService : uses
    InvoiceStatusObserver --> PrismaService : uses

    FeeCalculator o--> IFeeCalculationStrategy : delegates
    AreaBasedFeeStrategy --|> IFeeCalculationStrategy
    VoluntaryFeeStrategy --|> IFeeCalculationStrategy
    ParkingFeeStrategy --|> IFeeCalculationStrategy
    UtilityImportFeeStrategy --|> IFeeCalculationStrategy
```

> **Ghi chú mở rộng Strategy xuất báo cáo (TV2 — PR #43):** `IReportExportStrategy` (`ExcelExportStrategy`, `CsvExportStrategy`) tuân theo cùng cấu trúc Strategy Pattern để kết xuất `.xlsx` / `.csv` cho báo cáo tháng, quỹ tự nguyện mẫu Hình 1-1 và đối soát thu hộ.

---

## 2. Sơ đồ lớp Phân hệ Tài chính & Thu phí (MVC + Repository DI)

```mermaid
classDiagram
    direction LR

    class FeeTypeService {
        -IFeeRepository feeRepository
        -AreaBasedFeeStrategy areaBasedFeeStrategy
        -DomainEventBus eventBus
        +listFeeTypes(filters) Promise~Object~
        +createFeeType(payload, actorUserId) Promise~Object~
        +updateFeeType(id, payload, actorUserId) Promise~Object~
        +deleteFeeType(id, actorUserId) Promise~Object~
        +listVoluntaryCampaigns(filters) Promise~Object~
        +createVoluntaryCampaign(payload, actorUserId) Promise~Object~
    }

    class BillingPeriodService {
        -IBillingPeriodRepository billingPeriodRepository
        -IFeeRepository feeRepository
        -IInvoiceRepository invoiceRepository
        -FeeCalculator feeCalculator
        -ParkingFeeStrategy parkingFeeStrategy
        -DomainEventBus eventBus
        +listBillingPeriods(filters) Promise~Object~
        +createBillingPeriod(payload, actorUserId) Promise~Object~
        +generateInvoices(billingPeriodId, payload, actorUserId) Promise~Object~
        +calculateParkingFees(billingPeriodId, payload, actorUserId) Promise~Object~
        +closeBillingPeriod(id, actorUserId) Promise~Object~
    }

    class InvoiceService {
        -IInvoiceRepository invoiceRepository
        +listInvoices(filters) Promise~Object~
        +getInvoiceById(id) Promise~Object~
    }

    class PaymentService {
        -IPaymentRepository paymentRepository
        -IInvoiceRepository invoiceRepository
        -IFeeRepository feeRepository
        -IHouseholdRepository householdRepository
        -FeeCalculator feeCalculator
        -DomainEventBus eventBus
        +listPayments(filters) Promise~Object~
        +getPaymentReceipt(id) Promise~Object~
        +getHouseholdPaymentHistory(householdId, filters) Promise~Object~
        +createPayment(payload, idempotencyKey, actorUserId) Promise~Object~
        +voidPayment(id, voidReason, actorUserId) Promise~Object~
    }

    class UtilityService {
        -IBillingPeriodRepository billingPeriodRepository
        -IFeeRepository feeRepository
        -IUtilityBillRepository utilityBillRepository
        -UtilityImportFeeStrategy utilityStrategy
        -DomainEventBus eventBus
        +generateTemplate(format) Promise~Object~
        +previewImport(input) Promise~Object~
        +commitImport(input, actorUserId) Promise~Object~
    }

    class IFeeRepository {
        <<interface>>
        +findMany(filters)
        +findById(id)
        +findByCode(code)
        +findActiveByCategory(category)
        +findByIds(ids)
        +create(data)
        +update(id, data)
        +softDelete(id)
    }

    class IBillingPeriodRepository {
        <<interface>>
        +findMany(filters)
        +findById(id)
        +findByYearMonth(year, month)
        +findByCode(code)
        +create(data)
        +updateStatus(id, status)
    }

    class IInvoiceRepository {
        <<interface>>
        +findMany(filters)
        +findById(id)
        +findExistingHouseholdIdsByPeriod(billingPeriodId)
        +findActiveHouseholdsWithApartment()
        +createInvoicesWithItemsTransaction(invoicePayloads)
        +findActiveHouseholdsWithVehicles()
        +upsertInvoiceItemsByCategoryTransaction(billingPeriod, entries, category)
    }

    class IPaymentRepository {
        <<interface>>
        +findMany(filters)
        +findById(id)
        +findByIdempotencyKey(idempotencyKey)
        +findByHouseholdId(householdId, filters)
        +createPayment(data, txClient)
        +voidPayment(id, voidReason, voidedAt, txClient)
        +runInTransaction(callback)
    }

    class IUtilityBillRepository {
        <<interface>>
        +findApartmentsByCodes(codes)
        +findByPeriod(billingPeriodId)
        +findExistingKeysByPeriod(billingPeriodId)
        +commitUtilityBillsTransaction(billingPeriod, records, feeTypesByCode)
    }

    class PrismaFeeRepository
    class PrismaBillingPeriodRepository
    class PrismaInvoiceRepository
    class PrismaPaymentRepository
    class PrismaUtilityBillRepository

    PrismaFeeRepository --|> IFeeRepository
    PrismaBillingPeriodRepository --|> IBillingPeriodRepository
    PrismaInvoiceRepository --|> IInvoiceRepository
    PrismaPaymentRepository --|> IPaymentRepository
    PrismaUtilityBillRepository --|> IUtilityBillRepository

    FeeTypeService --> IFeeRepository
    BillingPeriodService --> IBillingPeriodRepository
    BillingPeriodService --> IFeeRepository
    BillingPeriodService --> IInvoiceRepository
    InvoiceService --> IInvoiceRepository
    PaymentService --> IPaymentRepository
    PaymentService --> IInvoiceRepository
    PaymentService --> IFeeRepository
    UtilityService --> IBillingPeriodRepository
    UtilityService --> IFeeRepository
    UtilityService --> IUtilityBillRepository
```

---

## 3. Sơ đồ lớp Domain Models (15 bảng Prisma 3NF — v1.0 + v2.0)

```mermaid
classDiagram
    direction TB

    class User {
        +UUID id
        +string username
        +string email
        +string passwordHash
        +string fullName
        +UserRole role
        +UserStatus status
        +DateTime passwordChangedAt
    }

    class RefreshToken {
        +UUID id
        +UUID userId
        +string tokenHash
        +boolean isRevoked
        +DateTime expiresAt
    }

    class AuditLog {
        +UUID id
        +UUID actorId
        +string action
        +string entityType
        +string entityId
        +Json detail
        +DateTime createdAt
    }

    class Apartment {
        +UUID id
        +string code
        +int floor
        +float areaSqm
        +ApartmentType type
        +ApartmentStatus status
    }

    class Household {
        +UUID id
        +string householdCode
        +UUID apartmentId
        +UUID headResidentId
        +HouseholdStatus status
        +Date moveInDate
        +Date moveOutDate
    }

    class Resident {
        +UUID id
        +UUID householdId
        +string fullName
        +string cccd
        +Date dateOfBirth
        +string gender
        +string relationshipToHead
        +ResidencyStatus residencyStatus
        +boolean isActive
    }

    class ResidentHistory {
        +UUID id
        +UUID residentId
        +UUID householdId
        +string changeType
        +Date changeDate
        +string note
        +UUID recordedById
    }

    class TemporaryResidence {
        +UUID id
        +UUID residentId
        +TemporaryResidenceType type
        +Date startDate
        +Date endDate
        +string address
        +string reason
        +string status
    }

    class FeeType {
        +UUID id
        +string code
        +string name
        +FeeCategory category
        +FeeCalculationMethod calculationMethod
        +int unitPrice
        +string unit
        +boolean isActive
    }

    class BillingPeriod {
        +UUID id
        +string code
        +string name
        +int year
        +int month
        +Date dueDate
        +BillingPeriodStatus status
    }

    class Invoice {
        +UUID id
        +string invoiceCode
        +UUID billingPeriodId
        +UUID householdId
        +int totalAmount
        +int paidAmount
        +InvoiceStatus status
        +Date dueDate
    }

    class InvoiceItem {
        +UUID id
        +UUID invoiceId
        +UUID feeTypeId
        +string feeName
        +float quantity
        +int unitPrice
        +int amount
        +string note
    }

    class Payment {
        +UUID id
        +string receiptCode
        +string idempotencyKey
        +UUID householdId
        +UUID invoiceId
        +UUID feeTypeId
        +string payerName
        +int amount
        +PaymentMethod method
        +PaymentStatus status
        +string voidReason
        +DateTime voidedAt
        +UUID collectedById
    }

    class Vehicle {
        +UUID id
        +UUID householdId
        +string licensePlate
        +VehicleType vehicleType
        +boolean isActive
        +Date registeredAt
        +Date unregisteredAt
    }

    class UtilityBill {
        +UUID id
        +UUID billingPeriodId
        +UUID apartmentId
        +UtilityType utilityType
        +float oldIndex
        +float newIndex
        +int amount
        +string status
    }

    User "1" --> "*" RefreshToken
    User "0..1" --> "*" AuditLog
    User "0..1" --> "*" ResidentHistory
    User "1" --> "*" Payment : collects

    Apartment "1" --> "*" Household
    Apartment "1" --> "*" UtilityBill

    Household "1" --> "*" Resident : members
    Household "0..1" --> "1" Resident : head
    Household "1" --> "*" ResidentHistory
    Household "1" --> "*" Invoice
    Household "1" --> "*" Payment
    Household "1" --> "*" Vehicle

    Resident "1" --> "*" ResidentHistory
    Resident "1" --> "*" TemporaryResidence

    BillingPeriod "1" --> "*" Invoice
    BillingPeriod "1" --> "*" UtilityBill

    Invoice "1" --> "*" InvoiceItem
    Invoice "0..1" --> "*" Payment
    FeeType "1" --> "*" InvoiceItem
    FeeType "0..1" --> "*" Payment : voluntary
```

---

## 4. Ánh xạ tệp nguồn thực tế

| Lớp / Nhóm | Đường dẫn tệp trong Repo |
|---|---|
| Singleton & EventBus | `backend/src/lib/prisma.js`, `backend/src/events/DomainEventBus.js`, `backend/src/events/eventTypes.js` |
| Observers | `backend/src/events/observers/AuditLogObserver.js`, `backend/src/events/observers/InvoiceStatusObserver.js` |
| Fee Strategies | `backend/src/patterns/strategies/fee/{IFeeCalculationStrategy,FeeCalculator,AreaBasedFeeStrategy,VoluntaryFeeStrategy,ParkingFeeStrategy,UtilityImportFeeStrategy,index}.js` |
| Billing Repositories | `backend/src/repositories/interfaces/I{Fee,BillingPeriod,Invoice,Payment,UtilityBill}Repository.js` & `backend/src/repositories/prisma/Prisma*Repository.js` |
| Billing Services | `backend/src/services/{feeType,billingPeriod,invoice,payment,utility}.service.js` |
| Domain Models | `backend/prisma/schema.prisma` (15 models, 15 enums) |
