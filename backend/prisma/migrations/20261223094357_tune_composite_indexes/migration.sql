-- DropIndex
DROP INDEX "payments_fee_type_id_idx";

-- DropIndex
DROP INDEX "payments_status_idx";

-- DropIndex
DROP INDEX "resident_histories_household_id_idx";

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "billing_periods_status_due_date_idx" ON "billing_periods"("status", "due_date");

-- CreateIndex
CREATE INDEX "households_status_created_at_idx" ON "households"("status", "created_at");

-- CreateIndex
CREATE INDEX "invoices_status_due_date_idx" ON "invoices"("status", "due_date");

-- CreateIndex
CREATE INDEX "payments_fee_type_id_status_payment_date_idx" ON "payments"("fee_type_id", "status", "payment_date");

-- CreateIndex
CREATE INDEX "payments_status_payment_date_idx" ON "payments"("status", "payment_date");

-- CreateIndex
CREATE INDEX "resident_histories_household_id_change_date_idx" ON "resident_histories"("household_id", "change_date");

-- CreateIndex
CREATE INDEX "resident_histories_change_date_idx" ON "resident_histories"("change_date");

-- CreateIndex
CREATE INDEX "residents_is_active_residency_status_idx" ON "residents"("is_active", "residency_status");

-- CreateIndex
CREATE INDEX "temporary_residences_status_end_date_idx" ON "temporary_residences"("status", "end_date");

-- CreateIndex
CREATE INDEX "utility_bills_billing_period_id_status_idx" ON "utility_bills"("billing_period_id", "status");

-- CreateIndex
CREATE INDEX "vehicles_is_active_vehicle_type_idx" ON "vehicles"("is_active", "vehicle_type");
