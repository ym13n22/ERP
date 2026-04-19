-- DropForeignKey
ALTER TABLE "OrderItem" DROP CONSTRAINT "OrderItem_bomId_fkey";

-- AlterTable
ALTER TABLE "OrderItem" ALTER COLUMN "bomId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "BOM"("id") ON DELETE SET NULL ON UPDATE CASCADE;
