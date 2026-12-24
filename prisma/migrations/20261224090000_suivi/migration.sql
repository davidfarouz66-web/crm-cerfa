CREATE UNIQUE INDEX "Cerfa_tenantId_numeroCerfa_key" ON "Cerfa" ("tenantId","numeroCerfa");
DROP INDEX "Cerfa_numeroCerfa_key";
ALTER TABLE "Donateur" ADD COLUMN "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], ADD COLUMN "nextContact" TIMESTAMP(3);
CREATE TABLE "Interaction" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "donateurId" TEXT NOT NULL REFERENCES "Donateur"("id") ON DELETE CASCADE ON UPDATE CASCADE, "body" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "Interaction_tenantId_donateurId_idx" ON "Interaction"("tenantId","donateurId");
CREATE TABLE "PaymentAlert" ("tenantId" TEXT NOT NULL,"reference" TEXT NOT NULL,"kind" TEXT NOT NULL,"cents" INT NOT NULL,"receiptId" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"reviewedAt" TIMESTAMP(3),PRIMARY KEY ("tenantId","reference","kind"));
ALTER TABLE "Interaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PaymentAlert" ENABLE ROW LEVEL SECURITY;
