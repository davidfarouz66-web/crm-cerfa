import { prisma } from "@/lib/db";
import { sendCerfaEmail, sendDonationNotification } from "@/lib/email";
import { generateCerfaPDF } from "@/lib/pdf";
import { generateMecenaPDF } from "@/lib/pdf-mecena";
import { uploadPDF } from "@/lib/storage";
import { generateNumeroCerfa } from "@/lib/utils";

type FreeDonationInput = {
  paymentLinkId: string;
  tenantId: string;
  amount: number;
  frequency: "ponctuel" | "mensuel";
  type: "particulier" | "entreprise";
  civilite?: string | null;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  companyName?: string | null;
  legalForm?: string | null;
  siret?: string | null;
  phone?: string | null;
  address: string;
  postalCode: string;
  city: string;
  country?: string | null;
  stripeSessionId: string;
  stripePaymentId?: string | null;
  stripeSubscriptionId?: string | null;
};

const clean = (value?: string | null) => value?.trim() || null;

function displayName(input: FreeDonationInput) {
  if (input.type === "entreprise") return clean(input.companyName) || "Entreprise";
  return `${clean(input.firstName) || ""} ${clean(input.lastName) || ""}`.trim() || input.email;
}

async function issueFreeDonationReceipt(donationId: string, input: FreeDonationInput, donorId: string) {
  const [association, link, donor] = await Promise.all([
    prisma.association.findFirst({ where: { tenantId: input.tenantId } }),
    prisma.lienPaiement.findUnique({ where: { id: input.paymentLinkId }, select: { titre: true } }),
    prisma.donateur.findUnique({ where: { id: donorId } }),
  ]);
  if (!association || !donor) throw new Error("Association ou donateur introuvable");
  if (!association.organismeEligibleMecenat) throw new Error("Association non marquée comme éligible au mécénat");

  const dateDon = new Date();
  const year = dateDon.getFullYear();
  const last = await prisma.cerfa.findFirst({
    where: { tenantId: input.tenantId, numeroCerfa: { startsWith: `A${year}/` } },
    orderBy: { numeroCerfa: "desc" },
  });
  let sequence = last ? parseInt(last.numeroCerfa.split("/")[1], 10) + 1 : 1;
  if (association.cerfaSequence > 0 && sequence < association.cerfaSequence) sequence = association.cerfaSequence;
  const numeroCerfa = generateNumeroCerfa(year, sequence);
  const objetDon = `Don via lien de paiement - ${link?.titre || "Don libre"}`;
  const pdfData = {
    numeroCerfa, donateur: donor, dateDon, montant: input.amount, modePaiement: "stripe", objetDon,
    natureDon: "numeraire", formeDon: "declaration_manuel",
    articleFiscal: association.articlesFiscauxAutorises || "200", dateEmission: new Date(), association,
  };
  const cerfa = await prisma.cerfa.create({
    data: {
      tenantId: input.tenantId, numeroCerfa, donateurId: donor.id, dateDon, montant: input.amount,
      modePaiement: "stripe", objetDon, natureDon: "numeraire", formeDon: "declaration_manuel",
      articleFiscal: pdfData.articleFiscal, dateEmission: pdfData.dateEmission,
    },
  });
  const bytes = input.type === "entreprise" ? await generateMecenaPDF(pdfData) : await generateCerfaPDF(pdfData);
  const fileName = `${input.tenantId}-${numeroCerfa.replace("/", "-")}.pdf`;
  await uploadPDF(fileName, bytes);
  const pdfPath = `/api/pdf/${fileName}`;
  await prisma.cerfa.update({ where: { id: cerfa.id }, data: { pdfPath } });
  await prisma.donLibre.update({ where: { id: donationId }, data: { cerfaId: cerfa.id, cerfaError: null } });
  await sendCerfaEmail({
    to: input.email, toName: displayName(input), numeroCerfa, montant: input.amount,
    dateDon, pdfPath, associationNom: association.nom,
  });
  const sentAt = new Date();
  await prisma.cerfa.update({ where: { id: cerfa.id }, data: { sentAt } });
  await prisma.donLibre.update({ where: { id: donationId }, data: { cerfaSentAt: sentAt } });
}

export async function recordFreeDonation(input: FreeDonationInput) {
  const existing = await prisma.donLibre.findUnique({ where: { stripeSessionId: input.stripeSessionId } });
  if (existing) return existing;
  const email = input.email.trim().toLowerCase();
  const donorData = {
    type: input.type,
    civilite: input.type === "particulier" ? clean(input.civilite) || "M" : null,
    nom: input.type === "entreprise" ? clean(input.companyName) || "Entreprise" : clean(input.lastName) || email.split("@")[0],
    prenom: input.type === "particulier" ? clean(input.firstName) : null,
    raisonSociale: input.type === "entreprise" ? clean(input.companyName) : null,
    formeJuridique: input.type === "entreprise" ? clean(input.legalForm) : null,
    siretDonateur: input.type === "entreprise" ? clean(input.siret) : null,
    telephone: clean(input.phone), adresse: clean(input.address), codePostal: clean(input.postalCode),
    ville: clean(input.city), pays: clean(input.country) || "France", email,
  };
  let donor = await prisma.donateur.findFirst({
    where: { tenantId: input.tenantId, email: { equals: email, mode: "insensitive" } },
  });
  donor = donor
    ? await prisma.donateur.update({ where: { id: donor.id }, data: donorData })
    : await prisma.donateur.create({ data: { tenantId: input.tenantId, ...donorData } });

  const donation = await prisma.donLibre.create({
    data: {
      lienPaiementId: input.paymentLinkId, donateurId: donor.id, tenantId: input.tenantId,
      montant: input.amount, frequence: input.frequency, email, type: input.type,
      civilite: clean(input.civilite), prenom: clean(input.firstName), nom: clean(input.lastName),
      raisonSociale: clean(input.companyName), formeJuridique: clean(input.legalForm), siret: clean(input.siret),
      telephone: clean(input.phone), adresse: clean(input.address), codePostal: clean(input.postalCode),
      ville: clean(input.city), pays: clean(input.country) || "France", stripeSessionId: input.stripeSessionId,
      stripePaymentId: clean(input.stripePaymentId), stripeSubscriptionId: clean(input.stripeSubscriptionId),
    },
  });
  try {
    await issueFreeDonationReceipt(donation.id, input, donor.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[free donation cerfa]", message);
    await prisma.donLibre.update({ where: { id: donation.id }, data: { cerfaError: message } }).catch(() => {});
  }
  try {
    const [link, association, admin] = await Promise.all([
      prisma.lienPaiement.findUnique({ where: { id: input.paymentLinkId }, select: { titre: true } }),
      prisma.association.findFirst({ where: { tenantId: input.tenantId }, select: { nom: true, email: true } }),
      prisma.user.findFirst({ where: { tenantId: input.tenantId, status: "active" }, select: { email: true } }),
    ]);
    const recipient = association?.email || admin?.email;
    if (recipient) await sendDonationNotification({
      to: recipient, associationNom: association?.nom || "Votre association",
      campagneTitre: `${link?.titre || "Lien de paiement"} (${input.frequency === "mensuel" ? "mensuel" : "ponctuel"})`,
      donateurNom: displayName(input), montant: input.amount, modePaiement: "stripe", anonyme: false,
    });
  } catch (error) {
    console.error("[free donation notification]", error);
  }
  return donation;
}
