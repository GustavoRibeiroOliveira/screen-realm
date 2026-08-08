-- CreateEnum
CREATE TYPE "SessionMode" AS ENUM ('BATTLE', 'NARRATIVE');

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "mode" "SessionMode" NOT NULL DEFAULT 'BATTLE',
ADD COLUMN     "activeDisplayImageId" TEXT,
ADD COLUMN     "combatState" JSONB;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_activeDisplayImageId_fkey" FOREIGN KEY ("activeDisplayImageId") REFERENCES "CampaignImage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
