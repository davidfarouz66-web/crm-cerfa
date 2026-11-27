export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/secret-store";
import { checkRateLimit, requestIp } from "@/lib/rate-limit";
import { getPublicBaseUrl } from "@/lib/public-url";

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const link = await prisma.lienPaiement.findUnique({ where: { slug } });
  if (!link || !link.actif) return NextResponse.json({ error: "Lien de paiement indisponible." }, { status: 404 });

  const rate = checkRateLimit(`free-checkout:${requestIp(req.headers)}:${link.id}`, 20, 10 * 60 * 1000);
  if (!rate.allowed) return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });

  const body = await req.json();
  const amount = Number(body.montant);
  const frequency = body.frequence === "mensuel" ? "mensuel" : "ponctuel";
  const donorType = body.type === "entreprise" ? "entreprise" : "particulier";
  const email = String(body.email || "").trim().toLowerCase();
  const requiredAddress = [body.adresse, body.codePostal, body.ville, body.pays].every((value) => String(value || "").trim());
  if (!Number.isFinite(amount) || amount < 1 || amount > 1_000_000) {
    return NextResponse.json({ error: "Le montant doit être compris entre 1 € et 1 000 000 €." }, { status: 400 });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Adresse email invalide." }, { status: 400 });
  if (!requiredAddress) return NextResponse.json({ error: "L'adresse complète est obligatoire pour établir le CERFA." }, { status: 400 });
  if (donorType === "particulier" && (!String(body.prenom || "").trim() || !String(body.nom || "").trim())) {
    return NextResponse.json({ error: "Le prénom et le nom sont obligatoires." }, { status: 400 });
  }
  if (donorType === "entreprise" && (!String(body.raisonSociale || "").trim() || !String(body.siret || "").trim())) {
    return NextResponse.json({ error: "La raison sociale et le SIRET sont obligatoires." }, { status: 400 });
  }
  if (frequency === "mensuel" && !link.donMensuelActif) return NextResponse.json({ error: "Le don mensuel n'est pas actif." }, { status: 400 });
  if (frequency === "ponctuel" && !link.donPonctuelActif) return NextResponse.json({ error: "Le don ponctuel n'est pas actif." }, { status: 400 });

  const settings = await prisma.settings.findMany({
    where: { tenantId: link.tenantId, key: { in: ["stripe_enabled", "stripe_secret_key"] } },
  });
  const values = Object.fromEntries(settings.map((setting) => [setting.key, setting.value]));
  if (values.stripe_enabled !== "true" || !values.stripe_secret_key) {
    return NextResponse.json({ error: "Le paiement Stripe n'est pas encore configuré." }, { status: 400 });
  }

  const stripe = new Stripe(decryptSecret(values.stripe_secret_key));
  const origin = getPublicBaseUrl();
  const metadata = {
    tenantId: link.tenantId,
    paymentLinkId: link.id,
    freeDonation: "true",
    montant: String(amount),
    frequence: frequency,
    email,
    type: donorType,
    civilite: String(body.civilite || "M").trim(),
    prenom: String(body.prenom || "").trim(),
    nom: String(body.nom || "").trim(),
    raisonSociale: String(body.raisonSociale || "").trim(),
    formeJuridique: String(body.formeJuridique || "").trim(),
    siret: String(body.siret || "").trim(),
    telephone: String(body.telephone || "").trim(),
    adresse: String(body.adresse || "").trim(),
    codePostal: String(body.codePostal || "").trim(),
    ville: String(body.ville || "").trim(),
    pays: String(body.pays || "France").trim(),
  };
  const session = await stripe.checkout.sessions.create({
    mode: frequency === "mensuel" ? "subscription" : "payment",
    customer_email: email,
    payment_method_types: ["card"],
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "eur",
        unit_amount: Math.round(amount * 100),
        recurring: frequency === "mensuel" ? { interval: "month" } : undefined,
        product_data: {
          name: frequency === "mensuel" ? `Don mensuel — ${link.titre}` : `Don — ${link.titre}`,
        },
      },
    }],
    metadata,
    subscription_data: frequency === "mensuel" ? { metadata } : undefined,
    success_url: `${origin}/don/${slug}/merci`,
    cancel_url: `${origin}/don/${slug}`,
  });
  return NextResponse.json({ url: session.url });
}
