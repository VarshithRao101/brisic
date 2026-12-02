-- AlterTable
ALTER TABLE "ArtistApplication" ADD COLUMN     "demoKey" TEXT,
ADD COLUMN     "demoType" TEXT,
ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'artist',
ALTER COLUMN "musicLinks" SET DEFAULT '',
ALTER COLUMN "bankName" DROP NOT NULL,
ALTER COLUMN "accountNumber" DROP NOT NULL,
ALTER COLUMN "accountName" DROP NOT NULL;
