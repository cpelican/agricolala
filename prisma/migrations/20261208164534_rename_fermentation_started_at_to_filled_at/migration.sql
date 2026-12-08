/*
  Warnings:

  - You are about to drop the column `startedAt` on the `Fermentation` table. All the data in the column will be lost.
  - Added the required column `filledAt` to the `Fermentation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Fermentation" DROP COLUMN "startedAt",
ADD COLUMN     "filledAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "ParcelMember" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;
