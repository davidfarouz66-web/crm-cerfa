import { prisma } from "@/lib/db";
import { sendDonationNotification } from "@/lib/email";

type FreeDonationInput = {
  paymentLinkId: string;
  tenantId: string;
  amount: number;
  frequency: "ponctuel" | "mensuel";
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  stripeSessionId: string;
  stripePaymentId?: string | null;
  stripeSubscriptionId?: string | null;
};

const clean = (value?: string | null) => value?.trim() || null;

export async function recordFreeDonation(input: FreeDonationInput) {
  const existing = await prisma.donLibre.findUnique({
    where: { stripeSessionId: input.stripeSessionId },
  });
  if (existing) return existing;

  const email = input.email.trim().toLowerCase();
  let donor = await prisma.donateur.findFirst({
    where: { tenantId: input.tenantId, email: { equals: email, mode: "insensitive" } },
  });

  if (!donor) {
    donor = await prisma.donateur.create({
      data: {
        tenantId: input.tenantId,
        type: "particulier",
        civilite: "M",
        nom: clean(input.lastName) || email.split("@")[0],
        prenom: clean(input.firstName),
        email,
      },
    });
  }

  const donation = await prisma.donLibre.create({
    data: {
      lienPaiementId: input.paymentLinkId,
      donateurId: donor.id,
      tenantId: input.tenantId,
      montant: input.amount,
      frequence: input.frequency,
      email,
      prenom: clean(input.firstName),
      nom: clean(input.lastName),
      stripeSessionId: input.stripeSessionId,
      stripePaymentId: clean(input.stripePaymentId),
      stripeSubscriptionId: clean(input.stripeSubscriptionId),
    },
  });

  try {
    const [link, association, admin] = await Promise.all([
      prisma.lienPaiement.findUnique({ where: { id: input.paymentLinkId }, select: { titre: true } }),
      prisma.association.findFirst({ where: { tenantId: input.tenantId }, select: { nom: true, email: true } }),
      prisma.user.findFirst({ where: { tenantId: input.tenantId, status: "active" }, select: { email: true } }),
    ]);
    const recipient = association?.email || admin?.email;
    if (recipient) {
      await sendDonationNotification({
        to: recipient,
        associationNom: association?.nom || "Votre association",
        campagneTitre: `${link?.titre || "Lien de paiement"} (${input.frequency === "mensuel" ? "mensuel" : "ponctuel"})`,
        donateurNom: `${clean(input.firstName) || ""} ${clean(input.lastName) || ""}`.trim() || email,
        montant: input.amount,
        modePaiement: "stripe",
        anonyme: false,
      });
    }
  } catch (error) {
    console.error("[free donation notification]", error);
  }

  return donation;
}
