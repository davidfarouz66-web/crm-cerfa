import Stripe from "stripe";
import { prisma } from "@/lib/db";
import { recordPaidGalaDonation } from "@/lib/gala-donations";
import { recordFreeDonation } from "@/lib/free-donations";

export async function recordStripeEvent(event: Stripe.Event, verifiedTenantId: string) {
  if (event.type === "invoice.payment_succeeded") {
    const invoice = event.data.object as Stripe.Invoice;
    const details = invoice.parent?.subscription_details;
    const metadata = details?.metadata;
    if (invoice.billing_reason !== "subscription_cycle" || invoice.status !== "paid" || invoice.currency !== "eur" || invoice.amount_paid <= 0 || !metadata || metadata.freeDonation !== "true") return;
    // Reuse the same tenant and resource validation as the initial payment.
    const session = { id: invoice.id, metadata, payment_status: "paid", currency: invoice.currency, amount_total: invoice.amount_paid, subscription: typeof details.subscription === "string" ? details.subscription : details.subscription.id, customer_details: { email: invoice.customer_email } };
    await recordStripeEvent({ type: "checkout.session.completed", data: { object: session } } as unknown as Stripe.Event, verifiedTenantId);
    return;
  }
  if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded")) {
    const session = event.data.object as Stripe.Checkout.Session;
    const meta = session.metadata || {};
    if (session.payment_status !== "paid" || session.currency !== "eur" || !session.amount_total || session.amount_total <= 0) return;
    if (meta.tenantId && meta.tenantId !== verifiedTenantId) throw new Error("Stripe tenant mismatch");
    if (meta.galaId) {
      const gala = await prisma.gala.findFirst({ where: { id: meta.galaId, tenantId: verifiedTenantId }, select: { id: true } });
      if (!gala) throw new Error("Stripe campaign mismatch");
    }
    if (meta.freeDonation === "true") {
      const link = await prisma.lienPaiement.findFirst({ where: { id: meta.paymentLinkId || "", tenantId: verifiedTenantId }, select: { id: true } });
      if (!link) throw new Error("Stripe payment link mismatch");
    }

    if (meta.galaId && (!meta.tenantId || meta.tenantId === verifiedTenantId)) {
      const montant = session.amount_total / 100;
      await recordPaidGalaDonation({
        galaId: meta.galaId,
        montant,
        nomAffiche: meta.nomAffiche || null,
        anonyme: meta.anonyme === "true",
        message: meta.message || null,
        type: meta.type || "particulier",
        prenom: meta.prenom || null,
        nom: meta.nom || null,
        raisonSociale: meta.raisonSociale || null,
        siret: meta.siret || null,
        email: meta.email || null,
        adresse: meta.adresse || null,
        codePostal: meta.codePostal || null,
        ville: meta.ville || null,
        cerfaDemande: meta.cerfaDemande === "true",
        modePaiement: "stripe",
        stripePaymentId: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
      });
    }

    if (meta.freeDonation === "true" && meta.paymentLinkId && meta.tenantId === verifiedTenantId) {
      await recordFreeDonation({
        paymentLinkId: meta.paymentLinkId,
        tenantId: verifiedTenantId,
        amount: session.amount_total / 100,
        frequency: meta.frequence === "mensuel" ? "mensuel" : "ponctuel",
        type: meta.type === "entreprise" ? "entreprise" : "particulier",
        civilite: meta.civilite || null,
        email: meta.email || session.customer_details?.email || "",
        firstName: meta.prenom || null,
        lastName: meta.nom || null,
        companyName: meta.raisonSociale || null,
        legalForm: meta.formeJuridique || null,
        siret: meta.siret || null,
        phone: meta.telephone || null,
        address: meta.adresse || "",
        postalCode: meta.codePostal || "",
        city: meta.ville || "",
        country: meta.pays || "France",
        stripeSessionId: session.id,
        stripePaymentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
        stripeSubscriptionId: typeof session.subscription === "string" ? session.subscription : null,
      });
    }
  }

}
