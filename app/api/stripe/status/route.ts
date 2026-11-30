import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { acceptableAccount, connectConfigured, connectStripe, requirePaymentAdmin } from "@/lib/stripe-connect";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await requirePaymentAdmin();
  if (user instanceof NextResponse) return user;
  const connection = await prisma.stripeConnection.findUnique({ where: { tenantId: user.tenantId } });
  const configured = connectConfigured();
  if (!connection) return NextResponse.json({ configured, connected: false });
  let ready = false;
  let verificationError = false;
  if (configured && connection.status === "connected" && connection.livemode === (process.env.STRIPE_CONNECT_MODE === "live")) {
    try {
      const account = await connectStripe().accounts.retrieve(connection.accountId);
      ready = acceptableAccount(account) && account.charges_enabled && account.payouts_enabled;
    } catch { verificationError = true; }
  }
  return NextResponse.json({ configured, connected: connection.status === "connected", accountId: connection.accountId, livemode: connection.livemode, ready, verificationError });
}
