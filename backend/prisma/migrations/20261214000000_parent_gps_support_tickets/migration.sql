-- Non-destructive migration: Parent GPS/School/Enrollment persistence & SupportTicket model

-- AlterTable ParentSubscription
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "student_dob" TEXT;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "class_dept" TEXT;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "school_lat" DOUBLE PRECISION;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "school_lng" DOUBLE PRECISION;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "school_maps_link" TEXT;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "delivery_address" TEXT;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "home_lat" DOUBLE PRECISION;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "home_lng" DOUBLE PRECISION;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "is_gps_verified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ParentSubscription" ADD COLUMN IF NOT EXISTS "trial_day" INTEGER NOT NULL DEFAULT 0;

-- CreateTable SupportTicket
CREATE TABLE IF NOT EXISTS "SupportTicket" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "order_id" TEXT,
    "category" TEXT NOT NULL,
    "urgency" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "messages" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SupportTicket_user_id_status_idx" ON "SupportTicket"("user_id", "status");
CREATE INDEX IF NOT EXISTS "SupportTicket_status_created_at_idx" ON "SupportTicket"("status", "created_at");

-- AddForeignKey (idempotent)
DO $$ BEGIN
    ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
