import Stripe from "stripe";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/secret-store";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireTenant } from "@/lib/tenant";
import { getPublicBaseUrl } from "@/lib/public-url";

export function connectConfigured() {
  return !!(process.env.STRIPE_CONNECT_SECRET_KEY && process.env.STRIPE_CONNECT_CLIENT_ID
    && process.env.STRIPE_CONNECT_WEBHOOK_SECRET
    && ["test", "live"].includes(process.env.STRIPE_CONNECT_MODE || ""));
}
export function connectStripe() {
  if (!connectConfigured()) throw new Error("La connexion Stripe doit être activée par Trouma Pro.");
  return new Stripe(process.env.STRIPE_CONNECT_SECRET_KEY!);
}
export function connectOrigin() {
  const url = new URL(process.env.STRIPE_CONNECT_BASE_URL || getPublicBaseUrl());
  if (url.protocol !== "https:" && !(process.env.STRIPE_CONNECT_MODE === "test" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error("HTTPS obligatoire pour Stripe Connect.");
  }
  return url.origin;
}
export function sameOrigin(req: Request) {
  return req.headers.get("origin") === connectOrigin();
}
// Recheck the user in the database: a suspended user or stale JWT must not connect accounts.
export async function requirePaymentAdmin() {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id;
  const user = id ? await prisma.user.findUnique({ where: { id }, select: { id: true, tenantId: true, role: true, status: true } }) : null;
  if (!user || user.status !== "active" || !["admin", "superadmin"].includes(user.role)
      || tenant.isReadOnly || user.tenantId !== tenant.tenantId) {
    return NextResponse.json({ error: "Seul un responsable de cet espace peut gérer Stripe." }, { status: 403 });
  }
  return { tenantId: tenant.tenantId, userId: user.id };
}
export function acceptableAccount(account: Stripe.Account) {
  return account.type === "standard" && account.controller?.losses?.payments === "stripe";
}
export async function stripePaymentContext(tenantId: string) {
  const rows = await prisma.settings.findMany({ where: { tenantId, key: { in: ["stripe_enabled", "stripe_secret_key"] } } });
  const values = Object.fromEntries(rows.map(s => [s.key, s.value]));
  if (values.stripe_enabled !== "true") throw new Error("Paiement par carte non activé.");
  const connection = await prisma.stripeConnection.findUnique({ where: { tenantId } });
  if (connection) {
    // Never silently fall back to an old key after a Connect account was revoked.
    if (connection.status !== "connected" || connection.livemode !== (process.env.STRIPE_CONNECT_MODE === "live")) throw new Error("Reconnectez le compte Stripe de l’association.");
    const stripe = connectStripe();
    const account = await stripe.accounts.retrieve(connection.accountId);
    if (!acceptableAccount(account) || !account.charges_enabled || !account.payouts_enabled) throw new Error("Finalisez l’activation du compte dans Stripe pour recevoir les dons.");
    return { stripe, options: { stripeAccount: connection.accountId } as Stripe.RequestOptions };
  }
  if (!values.stripe_secret_key) throw new Error("Le compte Stripe de l’association n’est pas connecté.");
  return { stripe: new Stripe(decryptSecret(values.stripe_secret_key)), options: {} as Stripe.RequestOptions };
}

// Public pages use the last Stripe verification. Checkout rechecks with Stripe.
export function stripeAvailable(
  settings: Record<string, string>,
  connection: { status: string; livemode: boolean; chargesEnabled: boolean; payoutsEnabled: boolean } | null,
) {
  if (settings.stripe_enabled !== "true") return false;
  if (!connection) return !!settings.stripe_secret_key;
  return connectConfigured() && connection.status === "connected"
    && connection.livemode === (process.env.STRIPE_CONNECT_MODE === "live")
    && connection.chargesEnabled && connection.payoutsEnabled;
}
