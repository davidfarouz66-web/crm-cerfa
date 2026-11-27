ALTER TABLE "DonLibre"
ADD COLUMN "type" TEXT NOT NULL DEFAULT 'particulier',
ADD COLUMN "civilite" TEXT,
ADD COLUMN "raisonSociale" TEXT,
ADD COLUMN "formeJuridique" TEXT,
ADD COLUMN "siret" TEXT,
ADD COLUMN "telephone" TEXT,
ADD COLUMN "adresse" TEXT,
ADD COLUMN "codePostal" TEXT,
ADD COLUMN "ville" TEXT,
ADD COLUMN "pays" TEXT NOT NULL DEFAULT 'France',
ADD COLUMN "cerfaId" TEXT,
ADD COLUMN "cerfaSentAt" TIMESTAMP(3),
ADD COLUMN "cerfaError" TEXT;

CREATE UNIQUE INDEX "DonLibre_cerfaId_key" ON "DonLibre"("cerfaId");

ALTER TABLE "DonLibre"
ADD CONSTRAINT "DonLibre_cerfaId_fkey"
FOREIGN KEY ("cerfaId") REFERENCES "Cerfa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
