-- CreateEnum
CREATE TYPE "OrderType" AS ENUM ('REGULAR', 'OPENING_BALANCE');

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'PARTIAL';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "paid_cents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "type" "OrderType" NOT NULL DEFAULT 'REGULAR';

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "paid_on" DATE NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "notes" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_at" TIMESTAMP(3),
    "voided_by_id" UUID,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "amount_cents" INTEGER NOT NULL,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payments_customer_id_paid_on_idx" ON "payments"("customer_id", "paid_on");

-- CreateIndex
CREATE INDEX "payments_paid_on_idx" ON "payments"("paid_on");

-- CreateIndex
CREATE INDEX "payment_allocations_order_id_idx" ON "payment_allocations"("order_id");

-- CreateIndex
CREATE INDEX "payment_allocations_payment_id_idx" ON "payment_allocations"("payment_id");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_voided_by_id_fkey" FOREIGN KEY ("voided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- DataMigration: every order already marked PAID becomes one payment that settles it,
-- so history is kept and the new balance rules (total - paid) hold for old data too.
CREATE TEMP TABLE "_paid_orders" AS
SELECT
  o."id" AS "order_id",
  o."customer_id",
  o."created_by_id",
  o."total_cents",
  gen_random_uuid() AS "payment_id",
  COALESCE(o."paid_at", o."created_at") AS "moment",
  ((COALESCE(o."paid_at", o."created_at") AT TIME ZONE 'UTC') AT TIME ZONE 'America/Maceio')::date AS "paid_on",
  CASE WHEN o."payment_method" = 'ON_CREDIT' THEN 'CASH' ELSE o."payment_method"::text END AS "method"
FROM "orders" o
WHERE o."payment_status" = 'PAID';

INSERT INTO "payments" ("id", "customer_id", "amount_cents", "paid_on", "method", "notes", "created_by_id", "created_at")
SELECT "payment_id", "customer_id", "total_cents", "paid_on", "method"::"PaymentMethod",
       'Migrado do pagamento anterior do pedido', "created_by_id", "moment"
FROM "_paid_orders";

INSERT INTO "payment_allocations" ("id", "payment_id", "order_id", "amount_cents")
SELECT gen_random_uuid(), "payment_id", "order_id", "total_cents" FROM "_paid_orders";

UPDATE "orders" SET "paid_cents" = "total_cents" WHERE "payment_status" = 'PAID';

DROP TABLE "_paid_orders";
