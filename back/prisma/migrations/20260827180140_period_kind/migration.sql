-- CreateEnum
CREATE TYPE "PeriodKind" AS ENUM ('CUSTOM', 'MONTHLY', 'WEEKLY');

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "periodKind" "PeriodKind" NOT NULL DEFAULT 'CUSTOM',
ADD COLUMN     "periodStartDay" INTEGER NOT NULL DEFAULT 1;
