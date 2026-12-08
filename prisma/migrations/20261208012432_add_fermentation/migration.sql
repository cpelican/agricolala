-- CreateEnum
CREATE TYPE "FermentationMode" AS ENUM ('SPONTANEOUS', 'PIED_DE_CUVE', 'INOCULATED');

-- CreateEnum
CREATE TYPE "FermentationStandard" AS ENUM ('BIODYNAMIC', 'ORGANIC');

-- CreateEnum
CREATE TYPE "WineColor" AS ENUM ('WHITE', 'ROSE', 'RED');

-- CreateEnum
CREATE TYPE "MustWeightUnit" AS ENUM ('BABO', 'BRIX', 'OECHSLE', 'DENSITY');

-- CreateEnum
CREATE TYPE "GrapeHealth" AS ENUM ('HEALTHY', 'SOME_ROT', 'MUCH_ROT');

-- CreateEnum
CREATE TYPE "GrapeSorting" AS ENUM ('NONE', 'VINEYARD', 'SORTING_TABLE');

-- CreateEnum
CREATE TYPE "TemperatureControl" AS ENUM ('NONE', 'COOLING', 'HEATING', 'BOTH');

-- CreateEnum
CREATE TYPE "DoseUnit" AS ENUM ('G_PER_HL', 'PERCENT_VOLUME');

-- CreateEnum
CREATE TYPE "FermentationAdditionKind" AS ENUM ('YEAST', 'PIED_DE_CUVE', 'YEAST_HULLS', 'AERATION', 'SO2', 'INERT_GAS', 'OTHER');

-- AlterTable
ALTER TABLE "ParcelMember" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;

-- CreateTable
CREATE TABLE "Fermentation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "vintage" INTEGER NOT NULL,
    "mode" "FermentationMode" NOT NULL DEFAULT 'SPONTANEOUS',
    "standard" "FermentationStandard" NOT NULL DEFAULT 'BIODYNAMIC',
    "color" "WineColor" NOT NULL,
    "harvestedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "mustWeightUnit" "MustWeightUnit" NOT NULL,
    "volumeL" DOUBLE PRECISION,
    "grapeHealth" "GrapeHealth",
    "sorting" "GrapeSorting",
    "temperatureControl" "TemperatureControl",
    "optedInAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fermentation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FermentationReading" (
    "id" TEXT NOT NULL,
    "fermentationId" TEXT NOT NULL,
    "measuredAt" TIMESTAMP(3) NOT NULL,
    "mustWeight" DOUBLE PRECISION,
    "temperatureC" DOUBLE PRECISION,
    "ph" DOUBLE PRECISION,
    "sugarGL" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FermentationReading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FermentationAddition" (
    "id" TEXT NOT NULL,
    "fermentationId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL,
    "kind" "FermentationAdditionKind" NOT NULL,
    "productName" TEXT,
    "dose" DOUBLE PRECISION,
    "doseUnit" "DoseUnit",
    "organic" BOOLEAN,
    "adviceLevel" "FermentationStandard",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FermentationAddition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Fermentation_userId_vintage_idx" ON "Fermentation"("userId", "vintage");

-- CreateIndex
CREATE INDEX "FermentationReading_fermentationId_measuredAt_idx" ON "FermentationReading"("fermentationId", "measuredAt");

-- CreateIndex
CREATE INDEX "FermentationAddition_fermentationId_addedAt_idx" ON "FermentationAddition"("fermentationId", "addedAt");

-- AddForeignKey
ALTER TABLE "Fermentation" ADD CONSTRAINT "Fermentation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FermentationReading" ADD CONSTRAINT "FermentationReading_fermentationId_fkey" FOREIGN KEY ("fermentationId") REFERENCES "Fermentation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FermentationAddition" ADD CONSTRAINT "FermentationAddition_fermentationId_fkey" FOREIGN KEY ("fermentationId") REFERENCES "Fermentation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
