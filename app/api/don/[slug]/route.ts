import { stripeAvailable } from "@/lib/stripe-connect";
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
    prisma.settings.findMany({ where: { tenantId: link.tenantId, key: { in: ["stripe_enabled", "stripe_secret_key"] } }, select: { key: true, value: true } }),
    prisma.stripeConnection.findUnique({ where: { tenantId: link.tenantId } }),
  ]);
  return NextResponse.json({
    ...link,
    tenantId: undefined,
    association: association ? { nom: association.nom, logoUrl: association.logoUrl } : { nom: "Association", logoUrl: null },
    paiementDisponible: stripeAvailable(Object.fromEntries(stripe.map(row => [row.key, row.value])), connection),
    recuFiscalDisponible: association?.organismeEligibleMecenat === true,
  });
}
