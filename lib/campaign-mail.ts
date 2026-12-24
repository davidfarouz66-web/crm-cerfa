import { prisma } from "./db";
import { audience } from "./audience";
import { isSegment } from "./segments";
import { sendMail } from "./mailer";
const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

function donorName(donor: {
  type: string;
  prenom: string | null;
  nom: string;
  raisonSociale: string | null;
}) {
  return donor.type === "entreprise"
    ? donor.raisonSociale || donor.nom
    : `${donor.prenom || ""} ${donor.nom}`.trim();
}

export async function dispatch(
  tenantId: string,
  id: string,
  subject: string,
  content: string,
  unique: Awaited<ReturnType<typeof audience>>,
) {
  let sent = 0;
  let failed = 0;
  const association = await prisma.association.findFirst({
    where: { tenantId: tenantId },
    select: { nom: true },
  });

  for (let index = 0; index < unique.length; index += 10) {
    const batch = unique.slice(index, index + 10);
    const results = await Promise.allSettled(
      batch.map((donor) =>
        sendMail({
          to: donor.email!,
          subject,
          html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#1e293b"><div style="border-bottom:4px solid #2563eb;padding:20px 0"><strong style="font-size:18px">${escapeHtml(association?.nom || "Votre association")}</strong></div><div style="padding:28px 0;font-size:15px;line-height:1.7;white-space:pre-wrap">${escapeHtml(content.replaceAll("{{nom}}", () => donorName(donor)))}</div><p style="border-top:1px solid #e2e8f0;padding-top:16px;color:#64748b;font-size:12px">Vous recevez ce message car votre adresse figure dans le fichier donateurs de l'association. Pour ne plus recevoir de communications, contactez l'association.</p></div>`,
        }),
      ),
    );
    sent += results.filter((result) => result.status === "fulfilled").length;
    failed += results.filter((result) => result.status === "rejected").length;
  }

  const completed = await prisma.campagneEmail.update({
    where: { id: id },
    data: {
      envoyes: sent,
      echecs: failed,
      statut: failed ? (sent ? "partiel" : "echec") : "envoye",
      completedAt: new Date(),
    },
  });

  return completed;
}
export async function processDue() {
  const now = Date.now();
  const scheduled = await prisma.settings.findMany({
    where: { key: { startsWith: "mailqueue:" } },
    orderBy: { key: "asc" },
    take: 100,
  });
  let processed = 0;
  for (const row of scheduled) {
    if (Number(row.key.split(":")[1]) > now) break;
    const job = JSON.parse(row.value);
    if (!isSegment(job.segment)) continue;
    const tenantId = row.tenantId;
    const members = await audience(tenantId, job.segment);
    const unique = members.filter((d) => job.addresses[d.id] === d.email);
    const campaign = await prisma.campagneEmail.findFirst({
      where: { id: job.id, tenantId, statut: "programmé" },
    });
    if (!campaign) continue;
    const claim = await prisma.campagneEmail.updateMany({
      where: { id: job.id, tenantId, statut: "programmé" },
      data: { statut: "en_cours", destinataires: unique.length },
    });
    if (!claim.count) continue;
    try {
      if (unique.length)
        await dispatch(
          tenantId,
          job.id,
          campaign.objet,
          campaign.contenu,
          unique,
        );
      else
        await prisma.campagneEmail.update({
          where: { id: job.id },
          data: { statut: "sans destinataire", completedAt: new Date() },
        });
      processed++;
    } catch {
      await prisma.campagneEmail.update({
        where: { id: job.id },
        data: { statut: "à vérifier" },
      });
    } finally {
      await prisma.settings.deleteMany({ where: { id: row.id, tenantId } });
    }
  }
  return processed;
}
