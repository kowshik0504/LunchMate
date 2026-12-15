-- CreateEnum OrderStatus (idempotent)
DO $$ BEGIN
    CREATE TYPE "OrderStatus" AS ENUM (
        'WAITING_DRIVER',
        'ASSIGNED',
        'FOOD_READY',
        'DRIVER_EN_ROUTE_HOME',
        'AT_DOORSTEP',
        'PICKED_UP',
        'AT_SCHOOL_GATE',
        'DELIVERED',
        'CANCELLED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AlterTable ParentSubscription
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "terms_accepted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "assigned_driver_id" TEXT;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "backup_driver_id" TEXT;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "driver_trial_day" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "driver_trial_status" TEXT NOT NULL DEFAULT 'NONE';

-- AlterTable DriverDetails
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "wallet_balance" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "is_available" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "is_backup" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 5.0;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "rating_count" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DriverDetails" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Normalize legacy Order.status strings and convert to OrderStatus enum safely
UPDATE "Order"
SET "status" = 'WAITING_DRIVER'
WHERE "status"::text NOT IN (
    'WAITING_DRIVER',
    'ASSIGNED',
    'FOOD_READY',
    'DRIVER_EN_ROUTE_HOME',
    'AT_DOORSTEP',
    'PICKED_UP',
    'AT_SCHOOL_GATE',
    'DELIVERED',
    'CANCELLED'
);

ALTER TABLE "Order" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Order" ALTER COLUMN "status" TYPE "OrderStatus" USING ("status"::text::"OrderStatus");
ALTER TABLE "Order" ALTER COLUMN "status" SET DEFAULT 'WAITING_DRIVER'::"OrderStatus";

-- AlterTable Order with live OTP, GPS corridor & settlement columns
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "daily_rate" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "driver_share" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "platform_share" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "student_name" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "school_name" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pickup_address" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "delivery_address" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "distance_km" DOUBLE PRECISION NOT NULL DEFAULT 3.0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "lunch_time" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pickup_otp" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "gate_otp" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "pickup_otp_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "gate_otp_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "driver_lat" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "driver_lng" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "home_lat" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "home_lng" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "school_lat" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "school_lng" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "off_route" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "off_route_meters" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "payment_mode" TEXT NOT NULL DEFAULT 'subscription';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "terms_accepted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "delivered_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "Order_parent_id_status_idx" ON "Order"("parent_id", "status");
CREATE INDEX IF NOT EXISTS "Order_driver_id_status_idx" ON "Order"("driver_id", "status");

-- CreateTable DriverRating
CREATE TABLE IF NOT EXISTS "DriverRating" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "parent_id" TEXT NOT NULL,
    "driver_id" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "feedback" TEXT,
    "trial_decision" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DriverRating_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DriverRating_order_id_key" ON "DriverRating"("order_id");

-- CreateTable LeavePause
CREATE TABLE IF NOT EXISTS "LeavePause" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "parent_phone" TEXT NOT NULL,
    "student_name" TEXT,
    "school_name" TEXT,
    "preset_id" TEXT NOT NULL,
    "holiday_name" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "days" INTEGER NOT NULL,
    "wallet_credited" INTEGER NOT NULL DEFAULT 0,
    "terms_accepted" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeavePause_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LeavePause_start_date_end_date_status_idx" ON "LeavePause"("start_date", "end_date", "status");

-- CreateTable Notification
CREATE TABLE IF NOT EXISTS "Notification" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "action_hash" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Notification_user_id_read_idx" ON "Notification"("user_id", "read");

-- CreateTable CustomSchool
CREATE TABLE IF NOT EXISTS "CustomSchool" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "board" TEXT NOT NULL DEFAULT 'Matriculation',
    "area" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "maps_link" TEXT,
    "submitted_by_id" TEXT,
    "submitted_by_name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "rejection_reason" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomSchool_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CustomSchool_district_status_idx" ON "CustomSchool"("district", "status");

-- Foreign keys (idempotent)
DO $$ BEGIN
    ALTER TABLE "DriverRating" ADD CONSTRAINT "DriverRating_order_id_fkey"
        FOREIGN KEY ("order_id") REFERENCES "Order"("order_id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "DriverRating" ADD CONSTRAINT "DriverRating_parent_id_fkey"
        FOREIGN KEY ("parent_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "DriverRating" ADD CONSTRAINT "DriverRating_driver_id_fkey"
        FOREIGN KEY ("driver_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "LeavePause" ADD CONSTRAINT "LeavePause_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
    ALTER TABLE "CustomSchool" ADD CONSTRAINT "CustomSchool_submitted_by_id_fkey"
        FOREIGN KEY ("submitted_by_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
