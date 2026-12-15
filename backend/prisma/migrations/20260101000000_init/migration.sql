-- Baseline migration representing initial LunchMate schema
CREATE TYPE "Role" AS ENUM ('PARENT', 'DRIVER', 'ADMIN');

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "password_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DriverDetails" (
    "driver_id" TEXT NOT NULL,
    "vehicle_model" TEXT,
    "license_number" TEXT,
    "approval_status" TEXT NOT NULL DEFAULT 'PENDING',
    "aadhaar_file_path" TEXT,
    "pan_file_path" TEXT,

    CONSTRAINT "DriverDetails_pkey" PRIMARY KEY ("driver_id")
);

CREATE TABLE "Order" (
    "order_id" TEXT NOT NULL,
    "parent_id" TEXT NOT NULL,
    "driver_id" TEXT,
    "status" TEXT NOT NULL,
    "total_amount" DOUBLE PRECISION NOT NULL,
    "otp_code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("order_id")
);

CREATE TABLE "Transaction" (
    "transaction_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("transaction_id")
);

ALTER TABLE "DriverDetails" ADD CONSTRAINT "DriverDetails_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Order" ADD CONSTRAINT "Order_parent_id_fkey"
    FOREIGN KEY ("parent_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Order" ADD CONSTRAINT "Order_driver_id_fkey"
    FOREIGN KEY ("driver_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
