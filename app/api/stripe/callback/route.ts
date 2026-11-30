import Stripe from "stripe";
import { decryptSecret } from "@/lib/secret-store";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { acceptableAccount, connectOrigin, connectStripe, requirePaymentAdmin } from "@/lib/stripe-connect";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const user = await requirePaymentAdmin();
  if (user instanceof NextResponse) return user;
  const finish = (status: string) => {
    const res = NextResponse.redirect(`${connectOrigin()}/parametres?tab=paiements&stripe=${status}`);
    res.cookies.set("stripe_connect_state", "", { path: "/api/stripe", maxAge: 0 });
    return res;
  };
  const state = req.nextUrl.searchParams.get("state");
  if (!state || state !== req.cookies.get("stripe_connect_state")?.value) return finish("invalid");
  // Atomic consumption prevents replay and simultaneous callbacks.
  const consumed = await prisma.stripeOAuthState.deleteMany({ where: { tenantId: user.tenantId, userId: user.userId, stateHash: crypto.createHash("sha256").update(state).digest("hex"), expiresAt: { gt: new Date() } } });
  if (consumed.count !== 1) return finish("invalid");
  if (req.nextUrl.searchParams.has("error")) return finish("refused");
  const code = req.nextUrl.searchParams.get("code");
  if (!code) return finish("invalid");
  try {
    const stripe = connectStripe();
    const token = await stripe.oauth.token({ grant_type: "authorization_code", code });
    if (!token.stripe_user_id || token.scope !== "read_write" || token.livemode !== (process.env.STRIPE_CONNECT_MODE === "live")) return finish("mode");
    const account = await stripe.accounts.retrieve(token.stripe_user_id);
    if (!acceptableAccount(account)) return finish("unsupported");
    const manualKey = await prisma.settings.findUnique({ where: { tenantId_key: { tenantId: user.tenantId, key: "stripe_secret_key" } } });
    if (manualKey?.value) {
      const oldAccount = await new Stripe(decryptSecret(manualKey.value)).accounts.retrieve(null);
      if (oldAccount.id !== account.id) return finish("different_account");
    }
    // Account replacement requires a planned migration of subscriptions and history.
    await prisma.$transaction(async tx => {
      const existing = await tx.stripeConnection.findUnique({ where: { tenantId: user.tenantId } });
      if (existing && existing.accountId !== account.id) throw new Error("ACCOUNT_REPLACEMENT");
      const data = { accountId: account.id, livemode: token.livemode!, status: "connected", chargesEnabled: account.charges_enabled, payoutsEnabled: account.payouts_enabled, connectedAt: new Date() };
      await tx.stripeConnection.upsert({ where: { tenantId: user.tenantId }, create: { tenantId: user.tenantId, ...data }, update: data });
      await tx.settings.upsert({ where: { tenantId_key: { tenantId: user.tenantId, key: "stripe_enabled" } }, create: { tenantId: user.tenantId, key: "stripe_enabled", value: "true" }, update: { value: "true" } });
    }, { isolationLevel: "Serializable" });
    return finish("connected");
  } catch {
    // Never log authorization codes, tokens or Stripe response bodies.
    return finish("error");
  }
}
