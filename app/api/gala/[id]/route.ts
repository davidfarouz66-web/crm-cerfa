export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTenant,rejectIfReadOnly } from "@/lib/tenant";
import { getPublicDonationUrl } from "@/lib/public-url";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gala = await prisma.gala.findUnique({
    where: { id },
    select: {
      id: true, alias:true,design:true,ambassadors:{select:{id:true,name:true,goal:true,gifts:{select:{montant:true}}}},
      titre: true,
      description: true,
      videoUrl: true,
      objectif: true,
      dateEvenement: true,
      lieu: true,
      typeProjet: true,
      langue: true,
      couleurPrimaire: true,
      couleurSecondaire: true,
      logoUrl: true,
      actif: true,
      totalCollecte: true,
      promesseEnabled: true,
      mensualiteEnabled: true,
      mensualiteOptions: true,
      mensualiteDebutMode: true,
      mensualiteDebutDate: true,
      tenantId: true,
      dons: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          montant: true,
          nomAffiche: true,
          anonyme: true,
          message: true,
          createdAt: true,
        },
      },
    },
  });
  if (!gala) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const [settings, gcConnection, association, stripeConnection] = await Promise.all([
    prisma.settings.findMany({
      where: {
        tenantId: gala.tenantId,
        key: { in: ["stripe_enabled", "stripe_secret_key", "gocardless_enabled"] },
      },
    }),
    prisma.goCardlessConnection.findUnique({
      where: { tenantId: gala.tenantId },
      select: { status: true },
    }).catch(() => null),
    prisma.association.findFirst({
      where: { tenantId: gala.tenantId },
      select: {
        nom: true,
        presentationPublique: true,
        objetSocial: true,
        email: true,
        telephone: true,
        remiseFondsDescription: true,
        organismeEligibleMecenat: true,
      },
    }),
    prisma.stripeConnection.findUnique({ where: { tenantId: gala.tenantId } }),
  ]);
  const values = Object.fromEntries(settings.map((s) => [s.key, s.value]));

  const { tenantId: _tenantId, ...publicGala } = gala;
  void _tenantId;
  return NextResponse.json({
    ...publicGala,
    ambassadors:gala.ambassadors.map(({gifts,...a})=>({...a,total:gifts.reduce((n,g)=>n+g.montant,0)})),
    publicDonationUrl: getPublicDonationUrl(id),
    organizer: association ? {
      nom: association.nom || null,
      presentation: association.presentationPublique || association.objetSocial || null,
      email: association.email || null,
      telephone: association.telephone || null,
      remiseFondsDescription: association.remiseFondsDescription || null,
      organismeEligibleMecenat: association.organismeEligibleMecenat,
    } : null,
    paymentMethods: {
      stripeReady: values.stripe_enabled === "true" && (stripeConnection ? stripeConnection.status === "connected" && stripeConnection.livemode === (process.env.STRIPE_CONNECT_MODE === "live") && stripeConnection.chargesEnabled && stripeConnection.payoutsEnabled : !!values.stripe_secret_key),
      gocardlessReady: values.gocardless_enabled === "true" && (gcConnection?.status === "connected" || !!process.env.GOCARDLESS_ACCESS_TOKEN),
    },
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const blocked=rejectIfReadOnly(t);if(blocked)return blocked;
  const { id } = await params;
  const body = await req.json();
  const gala = await prisma.gala.update({
    where: { id, tenantId: t.tenantId },
    data: {
      titre: body.titre,
      description: body.description || null,
      logoUrl: body.logoUrl || null,
      videoUrl: body.videoUrl || null,
      objectif: body.objectif ? parseFloat(body.objectif) : undefined,
      dateEvenement: body.dateEvenement ? new Date(body.dateEvenement) : undefined,
      lieu: body.lieu || null,
      typeProjet: body.typeProjet || undefined,
      langue: body.langue,
      couleurPrimaire: body.couleurPrimaire,
      couleurSecondaire: body.couleurSecondaire,
      actif: body.actif !== undefined ? body.actif : undefined,
      promesseEnabled: body.promesseEnabled !== undefined ? body.promesseEnabled : undefined,
      mensualiteEnabled: body.mensualiteEnabled !== undefined ? body.mensualiteEnabled : undefined,
      mensualiteOptions: body.mensualiteOptions || undefined,
      mensualiteDebutMode: body.mensualiteDebutMode || undefined,
      mensualiteDebutDate: body.mensualiteDebutDate ? new Date(body.mensualiteDebutDate) : undefined,
    },
  });
  return NextResponse.json(gala);
}
