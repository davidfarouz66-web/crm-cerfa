export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const link = await prisma.lienPaiement.findUnique({
    where: { slug },
    select: {
      id: true, design:true, titre: true, description: true, actif: true,
      donPonctuelActif: true, donMensuelActif: true, tenantId: true,
    },
  });
  if (!link || !link.actif) return NextResponse.json({ error: "Ce lien de paiement n'est plus actif." }, { status: 404 });
  const [association, stripe, connection] = await Promise.all([
    prisma.association.findFirst({ where: { tenantId: link.tenantId }, select: { nom: true, logoUrl: true, organismeEligibleMecenat: true } }),
    prisma.settings.findUnique({ where: { tenantId_key: { tenantId: link.tenantId, key: "stripe_enabled" } } }),
    prisma.stripeConnection.findUnique({ where: { tenantId: link.tenantId } }),
  ]);
  return NextResponse.json({
    ...link,
    tenantId: undefined,
    association: association ? { nom: association.nom, logoUrl: association.logoUrl } : { nom: "Association", logoUrl: null },
    paiementDisponible: stripe?.value === "true" && (!connection || (connection.status === "connected" && connection.livemode === (process.env.STRIPE_CONNECT_MODE === "live") && connection.chargesEnabled && connection.payoutsEnabled)),
    recuFiscalDisponible: association?.organismeEligibleMecenat === true,
  });
}
