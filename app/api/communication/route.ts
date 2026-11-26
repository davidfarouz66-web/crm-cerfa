export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";

const escapeHtml = (value: string) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

function donorName(donor: { type: string; prenom: string | null; nom: string; raisonSociale: string | null }) {
  return donor.type === "entreprise"
    ? donor.raisonSociale || donor.nom
    : `${donor.prenom || ""} ${donor.nom}`.trim();
}

export async function GET() {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const [contactable, history] = await Promise.all([
    prisma.donateur.count({
      where: { tenantId: tenant.tenantId, email: { not: null }, oppositionProspection: false },
    }),
    prisma.campagneEmail.findMany({
      where: { tenantId: tenant.tenantId }, orderBy: { createdAt: "desc" }, take: 10,
    }),
  ]);
  return NextResponse.json({ contactable, history });
}

export async function POST(req: Request) {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const readOnly = rejectIfReadOnly(tenant);
  if (readOnly) return readOnly;
  const body = await req.json();
  const subject = String(body.objet || "").trim();
  const content = String(body.contenu || "").trim();
  if (!subject || !content) return NextResponse.json({ error: "L'objet et le message sont obligatoires." }, { status: 400 });
  if (subject.length > 180 || content.length > 20_000) return NextResponse.json({ error: "Le message est trop long." }, { status: 400 });

  const donors = await prisma.donateur.findMany({
    where: { tenantId: tenant.tenantId, email: { not: null }, oppositionProspection: false },
    select: { id: true, type: true, prenom: true, nom: true, raisonSociale: true, email: true },
  });
  const unique = Array.from(new Map(donors.map((donor) => [donor.email!.trim().toLowerCase(), donor])).values());
  if (!unique.length) return NextResponse.json({ error: "Aucun donateur joignable par email." }, { status: 400 });

  const campaign = await prisma.campagneEmail.create({
    data: { tenantId: tenant.tenantId, objet: subject, contenu: content, destinataires: unique.length },
  });
  let sent = 0;
  let failed = 0;
  const association = await prisma.association.findFirst({ where: { tenantId: tenant.tenantId }, select: { nom: true } });

  for (let index = 0; index < unique.length; index += 10) {
    const batch = unique.slice(index, index + 10);
    const results = await Promise.allSettled(batch.map((donor) => sendMail({
      to: `${donorName(donor)} <${donor.email!}>`,
      subject,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1e293b"><div style="border-bottom:4px solid #2563eb;padding:20px 0"><strong style="font-size:18px">${escapeHtml(association?.nom || "Votre association")}</strong></div><div style="padding:28px 0;font-size:15px;line-height:1.7;white-space:pre-wrap">${escapeHtml(content)}</div><p style="border-top:1px solid #e2e8f0;padding-top:16px;color:#64748b;font-size:12px">Vous recevez ce message car votre adresse figure dans le fichier donateurs de l'association. Pour ne plus recevoir de communications, contactez l'association.</p></div>`,
    })));
    sent += results.filter((result) => result.status === "fulfilled").length;
    failed += results.filter((result) => result.status === "rejected").length;
  }

  const completed = await prisma.campagneEmail.update({
    where: { id: campaign.id },
    data: { envoyes: sent, echecs: failed, statut: failed ? (sent ? "partiel" : "echec") : "envoye", completedAt: new Date() },
  });
  return NextResponse.json(completed);
}
