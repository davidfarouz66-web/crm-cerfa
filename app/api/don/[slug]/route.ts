export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const link = await prisma.lienPaiement.findUnique({
    where: { slug },
    select: {
      id: true, titre: true, description: true, actif: true,
      donPonctuelActif: true, donMensuelActif: true, tenantId: true,
    },
  });
  if (!link || !link.actif) return NextResponse.json({ error: "Ce lien de paiement n'est plus actif." }, { status: 404 });
  const [association, stripe] = await Promise.all([
    prisma.association.findFirst({ where: { tenantId: link.tenantId }, select: { nom: true, logoUrl: true, organismeEligibleMecenat: true } }),
    prisma.settings.findUnique({ where: { tenantId_key: { tenantId: link.tenantId, key: "stripe_enabled" } } }),
  ]);
  return NextResponse.json({
    ...link,
    tenantId: undefined,
    association: association ? { nom: association.nom, logoUrl: association.logoUrl } : { nom: "Association", logoUrl: null },
    paiementDisponible: stripe?.value === "true",
    recuFiscalDisponible: association?.organismeEligibleMecenat === true,
  });
}
