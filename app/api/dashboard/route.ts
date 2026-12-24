import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { periode } from "@/lib/periode";

export async function GET(req: Request) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const current = new Date().getUTCFullYear();
  const annee = Number(new URL(req.url).searchParams.get("annee") ?? current);
  if (!Number.isInteger(annee) || annee < 1900 || annee > current)
    return NextResponse.json({ error: "Année incorrecte" }, { status: 400 });
  const tenantId = t.tenantId,
    actif = { tenantId, status: "actif" },
    dates = periode(annee);
  const [
    totalCerfa,
    totalDonateurs,
    derniersCerfa,
    receipts,
    association,
    libres,
    galas,
    manual,
    open,
    previous,
    unsent,
  ] = await prisma.$transaction([
    prisma.cerfa.count({ where: actif }),
    prisma.donateur.count({ where: { tenantId } }),
    prisma.cerfa.findMany({
      where: actif,
      take: 5,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        numeroCerfa: true,
        dateDon: true,
        modePaiement: true,
        montant: true,
        donateur: {
          select: { type: true, nom: true, prenom: true, raisonSociale: true },
        },
      },
    }),
    prisma.cerfa.findMany({
      where: { ...actif, dateDon: dates },
      select: { dateDon: true, montant: true, modePaiement: true },
    }),
    prisma.association.findFirst({
      where: { tenantId },
      select: { nom: true },
    }),
    prisma.donLibre.aggregate({
      where: { tenantId, statut: "paye", createdAt: dates },
      _sum: { montant: true },
    }),
    prisma.donGala.aggregate({
      where: {
        gala: { tenantId },
        createdAt: dates,
        OR: [
          { stripePaymentId: { not: null } },
          { gocardlessPaymentId: { not: null } },
        ],
      },
      _sum: { montant: true },
    }),
    prisma.donGala.aggregate({
      where: {
        gala: { tenantId },
        createdAt: dates,
        stripePaymentId: null,
        gocardlessPaymentId: null,
      },
      _sum: { montant: true },
    }),
    prisma.promesseDon.aggregate({
      where: { gala: { tenantId }, honore: false },
      _sum: { montant: true },
      _count: true,
    }),
    prisma.cerfa.aggregate({
      where: { ...actif, dateDon: periode(annee - 1) },
      _sum: { montant: true },
    }),
    prisma.cerfa.count({ where: { ...actif, dateDon: dates, sentAt: null } }),
  ]);
  const chartMois = "Jan Fév Mar Avr Mai Juin Juil Aoû Sep Oct Nov Déc"
    .split(" ")
    .map((mois) => ({ mois, total: 0, count: 0 }));
  const modes = new Map<
    string,
    { modePaiement: string; _sum: { montant: number }; _count: number }
  >();
  let cents = 0;
  for (const c of receipts) {
    const value = Math.round(c.montant * 100);
    cents += value;
    const m = chartMois[c.dateDon.getUTCMonth()];
    m.total += value;
    m.count++;
    const group = modes.get(c.modePaiement) ?? {
      modePaiement: c.modePaiement,
      _sum: { montant: 0 },
      _count: 0,
    };
    group._sum.montant += value;
    group._count++;
    modes.set(c.modePaiement, group);
  }
  for (const m of chartMois) m.total /= 100;
  for (const group of modes.values()) group._sum.montant /= 100;
  return NextResponse.json({
    annee,
    totalCerfa,
    totalDonateurs,
    derniersCerfa,
    cerfasAnnee: receipts.length,
    totalDonsAnnee: cents / 100,
    chartMois,
    parMode: Array.from(modes.values()),
    assocNom: association?.nom,
    online: (libres._sum.montant ?? 0) + (galas._sum.montant ?? 0),
    manual: manual._sum.montant ?? 0,
    pledges: open._sum.montant ?? 0,
    pledgeCount: open._count,
    previous: previous._sum.montant ?? 0,
    unsent,
  });
}
