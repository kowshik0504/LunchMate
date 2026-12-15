-- Idempotent migration for Driver KYC docs, online status, and service area
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "is_online" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "area" TEXT;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "license_doc_path" TEXT;
