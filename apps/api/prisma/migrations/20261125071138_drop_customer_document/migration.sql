/*
  Warnings:

  - You are about to drop the column `document` on the `customers` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "customers_document_key";

-- AlterTable
ALTER TABLE "customers" DROP COLUMN "document";
