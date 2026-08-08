-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "activeMapImageId" TEXT;

-- AlterTable
ALTER TABLE "CampaignImage" ADD COLUMN     "gridColumns" INTEGER NOT NULL DEFAULT 20,
ADD COLUMN     "gridRows" INTEGER NOT NULL DEFAULT 20;

-- CreateTable
CREATE TABLE "Token" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "mapImageId" TEXT NOT NULL,
    "characterId" TEXT,
    "label" TEXT,
    "color" TEXT,
    "gridX" INTEGER NOT NULL DEFAULT 0,
    "gridY" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Token_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_activeMapImageId_fkey" FOREIGN KEY ("activeMapImageId") REFERENCES "CampaignImage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Token" ADD CONSTRAINT "Token_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Token" ADD CONSTRAINT "Token_mapImageId_fkey" FOREIGN KEY ("mapImageId") REFERENCES "CampaignImage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Token" ADD CONSTRAINT "Token_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character"("id") ON DELETE CASCADE ON UPDATE CASCADE;
