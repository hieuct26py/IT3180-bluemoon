-- Ensure at most one active vehicle can hold the same normalized license plate (case-insensitive)
CREATE UNIQUE INDEX "vehicles_active_license_plate_unique_idx"
ON "vehicles" (UPPER("license_plate"))
WHERE "is_active" = true;
