-- AlterTable
ALTER TABLE "Fermentation" ADD COLUMN     "startObservedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ParcelMember" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;
