-- Deduplicate legacy User.phone rows before creating unique index
WITH ranked_users AS (
    SELECT id, phone, ROW_NUMBER() OVER (PARTITION BY phone ORDER BY created_at DESC, id DESC) AS rn
    FROM "User"
)
UPDATE "User" u
SET phone = u.phone || '_legacy_' || u.id
FROM ranked_users r
WHERE u.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS "User_phone_key" ON "User"("phone");

-- CreateTable ParentSubscription
CREATE TABLE IF NOT EXISTS "ParentSubscription" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "parent_phone" TEXT NOT NULL,
    "student_name" TEXT,
    "school_name" TEXT,
    "school_district" TEXT,
    "lunch_time" TEXT,
    "distance_km" DOUBLE PRECISION NOT NULL DEFAULT 3.0,
    "selected_plan_id" TEXT,
    "subscription_plan" TEXT,
    "plan_days" INTEGER NOT NULL DEFAULT 0,
    "daily_rate" INTEGER NOT NULL DEFAULT 0,
    "subscription_status" TEXT NOT NULL DEFAULT 'INACTIVE',
    "is_subscription_paid" BOOLEAN NOT NULL DEFAULT false,
    "pass_remaining_days" INTEGER NOT NULL DEFAULT 0,
    "wallet_balance" INTEGER NOT NULL DEFAULT 0,
    "escrow_locked_amount" INTEGER NOT NULL DEFAULT 0,
    "has_used_trial" BOOLEAN NOT NULL DEFAULT false,
    "pending_txn_id" TEXT,
    "last_paid_txn_id" TEXT,
    "last_utr_number" TEXT,
    "subscription_paid_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ParentSubscription_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ParentSubscription_user_id_key" ON "ParentSubscription"("user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "ParentSubscription_parent_phone_key" ON "ParentSubscription"("parent_phone");

-- AlterTable Transaction with YouPI & Escrow metadata
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "order_ref" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "gateway" TEXT NOT NULL DEFAULT 'YOUPI';
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "plan_id" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "plan_name" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "plan_days" INTEGER;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "daily_rate" INTEGER;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "distance_km" DOUBLE PRECISION;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "gross_amount" DOUBLE PRECISION;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "wallet_used" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'INR';
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "utr_number" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "upi_vpa" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "upi_intent" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "student_name" TEXT;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "expires_at" TIMESTAMP(3);
ALTER TABLE "Transaction" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "Transaction_utr_number_key" ON "Transaction"("utr_number");
CREATE INDEX IF NOT EXISTS "Transaction_user_id_status_idx" ON "Transaction"("user_id", "status");
CREATE INDEX IF NOT EXISTS "Transaction_timestamp_idx" ON "Transaction"("timestamp");

DO $$ BEGIN
    ALTER TABLE "ParentSubscription" ADD CONSTRAINT "ParentSubscription_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
