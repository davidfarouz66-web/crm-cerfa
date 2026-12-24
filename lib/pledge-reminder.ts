import { prisma } from "@/lib/db";
import { getPublicBaseUrl } from "@/lib/public-url";
import { sendMail } from "@/lib/mailer";

export async function remind(id: string, galaId: string, automatic = false) {
  const scope = { id, galaId, honore: false };
  const pledge = await prisma.promesseDon.findFirst({
    where: { ...scope, gala: { actif: true, promesseEnabled: true } },
  });
  if (
    !pledge?.email ||
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(pledge.email)
  )
    return false;
  const locked = await prisma.promesseDon.updateMany({
    where: { ...scope, rappelEnvoye: automatic ? false : pledge.rappelEnvoye },
    data: { rappelEnvoye: true },
  });
  if (!locked.count) return false;
  try {
    await sendMail({
      to: pledge.email,
      subject: "Votre promesse de don",
      html: `<p>Merci pour votre engagement de ${pledge.montant} €.</p><a href="${getPublicBaseUrl()}/campagnes/${galaId}/don?montant=${pledge.montant}">Finaliser mon don</a><p>Si vous avez déjà réglé votre don, ignorez ce message.</p>`,
    });
    return true;
  } catch (error) {
    if (!pledge.rappelEnvoye)
      await prisma.promesseDon.updateMany({
        where: scope,
        data: { rappelEnvoye: false },
      });
    throw error;
  }
}
