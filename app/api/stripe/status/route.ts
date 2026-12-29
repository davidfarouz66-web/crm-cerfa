import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { acceptableAccount, connectConfigured, connectStripe, requirePaymentAdmin } from "@/lib/stripe-connect";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await requirePaymentAdmin();
  if (user instanceof NextResponse) return user;
  const tenantId = user.tenantId;
  const [connection, settings] = await Promise.all([
    prisma.stripeConnection.findUnique({ where: { tenantId } }),
    prisma.settings.findMany({ where: { tenantId, key: { in: ["stripe_enabled", "stripe_secret_key"] } }, select: { key: true, value: true } }),
  ]);
  const configured = connectConfigured();
  const enabled = settings.some(row => row.key === "stripe_enabled" && row.value === "true");
  const live = process.env.STRIPE_CONNECT_MODE === "live";
  if (!connection) {
    const manual = settings.some(row => row.key === "stripe_secret_key" && !!row.value);
    return NextResponse.json({ configured, connected: false, manual, enabled, live });
  }

  const connected = connection.status === "connected";
  const wrongMode = connection.livemode !== live;
  let ready = false;
  let verificationError = false;
  if (configured && connected && !wrongMode) {
    try {
      const account = await connectStripe().accounts.retrieve(connection.accountId);
      const chargesEnabled = acceptableAccount(account) && account.charges_enabled;
      const payoutsEnabled = account.payouts_enabled;
      if (chargesEnabled !== connection.chargesEnabled || payoutsEnabled !== connection.payoutsEnabled) {
        // Recover from missed account.updated notifications without overriding a revocation.
        const updated = await prisma.stripeConnection.updateMany({
          where: { tenantId, accountId: connection.accountId, status: "connected", connectedAt: connection.connectedAt },
          data: { chargesEnabled, payoutsEnabled },
        });
        if (!updated.count) throw new Error("Connection changed");
      }
      ready = chargesEnabled && payoutsEnabled;
    } catch { verificationError = true; }
  }
  return NextResponse.json({ configured, connected, enabled, live, wrongMode, accountId: connection.accountId, ready, verificationError });
}
