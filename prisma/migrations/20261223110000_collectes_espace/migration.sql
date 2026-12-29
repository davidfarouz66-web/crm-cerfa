BEGIN;
SET LOCAL lock_timeout = '10s';
-- AlterTable
ALTER TABLE "LienPaiement" ADD COLUMN     "design" JSONB;

-- AlterTable
ALTER TABLE "Gala" ADD COLUMN     "alias" TEXT,
ADD COLUMN     "design" JSONB;

-- AlterTable
ALTER TABLE "DonGala" ADD COLUMN     "ambassadorId" TEXT;

-- CreateTable
CREATE TABLE "Ambassador" (
    "id" TEXT NOT NULL,
    "galaId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "goal" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Ambassador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guest" (
    "id" TEXT NOT NULL,
    "galaId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'invité',
    "seat" TEXT,
    "arrived" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Guest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorAccess" (
    "email" TEXT NOT NULL,
    "challenge" TEXT NOT NULL,
    "until" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "sent" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "session" TEXT,
    "expires" TIMESTAMP(3),

    CONSTRAINT "DonorAccess_pkey" PRIMARY KEY ("email")
);

-- CreateIndex
CREATE INDEX "Ambassador_galaId_idx" ON "Ambassador"("galaId");

-- CreateIndex
CREATE UNIQUE INDEX "Guest_token_key" ON "Guest"("token");

-- CreateIndex
CREATE UNIQUE INDEX "Guest_galaId_seat_key" ON "Guest"("galaId", "seat");

-- CreateIndex
CREATE UNIQUE INDEX "Guest_galaId_email_key" ON "Guest"("galaId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "DonorAccess_session_key" ON "DonorAccess"("session");

-- CreateIndex
CREATE UNIQUE INDEX "Gala_alias_key" ON "Gala"("alias");

-- AddForeignKey
ALTER TABLE "DonGala" ADD CONSTRAINT "DonGala_ambassadorId_fkey" FOREIGN KEY ("ambassadorId") REFERENCES "Ambassador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ambassador" ADD CONSTRAINT "Ambassador_galaId_fkey" FOREIGN KEY ("galaId") REFERENCES "Gala"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guest" ADD CONSTRAINT "Guest_galaId_fkey" FOREIGN KEY ("galaId") REFERENCES "Gala"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DonorAccess" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Guest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Ambassador" ENABLE ROW LEVEL SECURITY;
COMMIT;
