import { audience } from "@/lib/audience";
import { isSegment } from "@/lib/segments";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { dispatch } from "@/lib/campaign-mail";
import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";

export async function GET(req: Request) {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const key = new URL(req.url).searchParams.get("segment") ?? "all";
  if (!isSegment(key))
    return NextResponse.json({ error: "Groupe inconnu" }, { status: 400 });
  const [contacts, history, queue, pending] = await Promise.all([
    audience(tenant.tenantId, key),
    prisma.campagneEmail.findMany({
      where: { tenantId: tenant.tenantId, statut: { not: "programmé" } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.settings.findMany({
      where: { tenantId: tenant.tenantId, key: { startsWith: "mailqueue:" } },
      select: { key: true },
    }),
    prisma.campagneEmail.findMany({
      where: { tenantId: tenant.tenantId, statut: "programmé" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return NextResponse.json({
    contactable: contacts.length,
    history: [...pending, ...history].map((c) => ({
      ...c,
      due:
        Number(
          queue.find((q) => q.key.endsWith(":" + c.id))?.key.split(":")[1],
        ) || null,
    })),
  });
}

export async function POST(req: Request) {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const readOnly = rejectIfReadOnly(tenant);
  if (readOnly) return readOnly;
  const body = await req.json();
  const subject = String(body.objet || "").trim();
  const content = String(body.contenu || "").trim();
  if (!subject || !content)
    return NextResponse.json(
      { error: "L'objet et le message sont obligatoires." },
      { status: 400 },
    );
  if (subject.length > 180 || content.length > 20_000)
    return NextResponse.json(
      { error: "Le message est trop long." },
      { status: 400 },
    );

  if (!isSegment(body.segment))
    return NextResponse.json(
      { error: "Choisissez un groupe" },
      { status: 400 },
    );
  const unique = await audience(tenant.tenantId, body.segment);
  if (unique.length !== body.count)
    return NextResponse.json(
      { error: "Le groupe a changé. Rechargez la page." },
      { status: 409 },
    );
  if (!unique.length)
    return NextResponse.json(
      { error: "Aucun donateur joignable par email." },
      { status: 400 },
    );

  const tenantId = tenant.tenantId;
  const data = {
    tenantId,
    objet: subject,
    contenu: content,
    destinataires: unique.length,
  };
  if (body.due) {
    const due = Date.parse(body.due);
    if (!Number.isFinite(due) || due <= Date.now())
      return NextResponse.json(
        { error: "Choisissez une date future." },
        { status: 400 },
      );
    const job = await prisma.$transaction(async (tx) => {
      const campaign = await tx.campagneEmail.create({
        data: { ...data, statut: "programmé" },
      });
      await tx.settings.create({
        data: {
          tenantId,
          key: "mailqueue:" + due + ":" + campaign.id,
          value: JSON.stringify({
            id: campaign.id,
            segment: body.segment,
            addresses: Object.fromEntries(unique.map((d) => [d.id, d.email])),
          }),
        },
      });
      return campaign;
    });
    return NextResponse.json(job);
  }
  const campaign = await prisma.campagneEmail.create({ data });
  return NextResponse.json(
    await dispatch(tenantId, campaign.id, subject, content, unique),
  );
}
export async function DELETE(req: Request) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const ro = rejectIfReadOnly(t);
  if (ro) return ro;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return new Response(null, { status: 400 });
  const tenantId = t.tenantId;
  const ok = await prisma.$transaction(async (tx) => {
    const cancelled = await tx.campagneEmail.updateMany({
      where: { tenantId, id, statut: "programmé" },
      data: { statut: "annulé" },
    });
    if (cancelled.count)
      await tx.settings.deleteMany({
        where: {
          tenantId,
          key: { startsWith: "mailqueue:", endsWith: ":" + id },
        },
      });
    return !!cancelled.count;
  });
  return NextResponse.json({ ok }, { status: ok ? 200 : 409 });
}
