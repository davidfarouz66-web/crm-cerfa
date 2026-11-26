CREATE TABLE "LienPaiement" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "titre" TEXT NOT NULL DEFAULT 'Faire un don',
    "description" TEXT,
    "slug" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "donPonctuelActif" BOOLEAN NOT NULL DEFAULT true,
    "donMensuelActif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LienPaiement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DonLibre" (
    "id" TEXT NOT NULL,
    "lienPaiementId" TEXT NOT NULL,
    "donateurId" TEXT,
    "tenantId" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "frequence" TEXT NOT NULL DEFAULT 'ponctuel',
    "email" TEXT NOT NULL,
    "prenom" TEXT,
    "nom" TEXT,
    "stripeSessionId" TEXT NOT NULL,
    "stripePaymentId" TEXT,
    "stripeSubscriptionId" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'paye',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DonLibre_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CampagneEmail" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "destinataires" INTEGER NOT NULL DEFAULT 0,
    "envoyes" INTEGER NOT NULL DEFAULT 0,
    "echecs" INTEGER NOT NULL DEFAULT 0,
    "statut" TEXT NOT NULL DEFAULT 'en_cours',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "CampagneEmail_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LienPaiement_slug_key" ON "LienPaiement"("slug");
CREATE INDEX "LienPaiement_tenantId_idx" ON "LienPaiement"("tenantId");
CREATE UNIQUE INDEX "DonLibre_stripeSessionId_key" ON "DonLibre"("stripeSessionId");
CREATE UNIQUE INDEX "DonLibre_stripePaymentId_key" ON "DonLibre"("stripePaymentId");
CREATE INDEX "DonLibre_tenantId_idx" ON "DonLibre"("tenantId");
CREATE INDEX "DonLibre_lienPaiementId_idx" ON "DonLibre"("lienPaiementId");
CREATE INDEX "DonLibre_donateurId_idx" ON "DonLibre"("donateurId");
CREATE INDEX "CampagneEmail_tenantId_idx" ON "CampagneEmail"("tenantId");

ALTER TABLE "DonLibre" ADD CONSTRAINT "DonLibre_lienPaiementId_fkey" FOREIGN KEY ("lienPaiementId") REFERENCES "LienPaiement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DonLibre" ADD CONSTRAINT "DonLibre_donateurId_fkey" FOREIGN KEY ("donateurId") REFERENCES "Donateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
