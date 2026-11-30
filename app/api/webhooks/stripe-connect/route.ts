import Stripe from "stripe";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { acceptableAccount, connectStripe } from "@/lib/stripe-connect";
import { recordStripeEvent } from "@/lib/stripe-events";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Signature manquante" }, { status: 400 });
  let event: Stripe.Event;
  try { event = connectStripe().webhooks.constructEvent(await req.text(), signature, process.env.STRIPE_CONNECT_WEBHOOK_SECRET!); }
  catch { return NextResponse.json({ error: "Webhook invalide" }, { status: 400 }); }
  if (!event.account) return NextResponse.json({ received: true });
  const connection = await prisma.stripeConnection.findUnique({ where: { accountId: event.account } });
  if (!connection || connection.livemode !== event.livemode) return NextResponse.json({ received: true });
  if (event.type === "account.application.deauthorized") {
    // Ignore a delayed revocation that predates a successful reconnection.
    await prisma.stripeConnection.updateMany({ where: { tenantId: connection.tenantId, connectedAt: { lte: new Date(event.created * 1000) } }, data: { status: "disconnected", chargesEnabled: false, payoutsEnabled: false } });
  } else if (event.type === "account.updated" && connection.status === "connected") {
    const account = await connectStripe().accounts.retrieve(connection.accountId);
    await prisma.stripeConnection.update({ where: { tenantId: connection.tenantId }, data: { chargesEnabled: acceptableAccount(account) && account.charges_enabled, payoutsEnabled: account.payouts_enabled } });
  } else {
    // Payments already collected still belong to the original association after revocation.
    await recordStripeEvent(event, connection.tenantId);
  }
  return NextResponse.json({ received: true });
}
