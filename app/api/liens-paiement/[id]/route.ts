export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const readOnly = rejectIfReadOnly(tenant);
  if (readOnly) return readOnly;
  const { id } = await params;
  const current = await prisma.lienPaiement.findFirst({ where: { id, tenantId: tenant.tenantId } });
  if (!current) return NextResponse.json({ error: "Lien introuvable." }, { status: 404 });
  const body = await req.json();
  const updated = await prisma.lienPaiement.update({
    where: { id },
    data: { actif: typeof body.actif === "boolean" ? body.actif : current.actif },
  });
  return NextResponse.json(updated);
}
