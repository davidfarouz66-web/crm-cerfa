export const dynamic = "force-dynamic";

import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";

export async function GET() {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const links = await prisma.lienPaiement.findMany({
    where: { tenantId: tenant.tenantId },
    include: { _count: { select: { dons: true } }, dons: { select: { montant: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(links.map(({ dons, ...link }) => ({
    ...link,
    totalCollecte: dons.reduce((sum, donation) => sum + donation.montant, 0),
  })));
}

export async function POST(req: Request) {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const readOnly = rejectIfReadOnly(tenant);
  if (readOnly) return readOnly;

  const body = await req.json();
  const title = String(body.titre || "").trim();
  const oneTime = body.donPonctuelActif !== false;
  const monthly = body.donMensuelActif !== false;
  if (!title) return NextResponse.json({ error: "Le titre est obligatoire." }, { status: 400 });
  if (!oneTime && !monthly) return NextResponse.json({ error: "Activez au moins un type de don." }, { status: 400 });

  const link = await prisma.lienPaiement.create({
    data: {
      tenantId: tenant.tenantId,
      titre: title,
      description: String(body.description || "").trim() || null,
      slug: crypto.randomBytes(7).toString("hex"),
      donPonctuelActif: oneTime,
      donMensuelActif: monthly,
    },
  });
  return NextResponse.json(link, { status: 201 });
}
