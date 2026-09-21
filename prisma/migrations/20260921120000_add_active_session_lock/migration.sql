-- AlterTable
ALTER TABLE "TableSession" ADD COLUMN "activeLock" TEXT;

-- Backfill the lock for any sessions that are still live, so the unique
-- index below reflects the true active set.
UPDATE "TableSession" SET "activeLock" = 'ACTIVE'
WHERE "status" IN ('ACTIVE', 'BILL_REQUESTED', 'PAYMENT_PENDING');

-- CreateIndex
CREATE UNIQUE INDEX "TableSession_tableId_activeLock_key" ON "TableSession"("tableId", "activeLock");
