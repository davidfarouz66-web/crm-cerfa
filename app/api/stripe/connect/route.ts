import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { connectConfigured, connectOrigin, requirePaymentAdmin, sameOrigin } from "@/lib/stripe-connect";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const user = await requirePaymentAdmin();
  if (user instanceof NextResponse) return user;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Origine invalide." }, { status: 403 });
  if (!connectConfigured()) return NextResponse.json({ error: "La connexion autonome Stripe n’est pas encore activée par Trouma Pro." }, { status: 503 });
  const state = crypto.randomBytes(32).toString("hex");
  const data = { userId: user.userId, stateHash: crypto.createHash("sha256").update(state).digest("hex"), expiresAt: new Date(Date.now() + 10 * 60_000) };
  await prisma.stripeOAuthState.upsert({ where: { tenantId: user.tenantId }, create: { tenantId: user.tenantId, ...data }, update: data });
  const url = new URL("https://connect.stripe.com/oauth/authorize");
  url.search = new URLSearchParams({ response_type: "code", client_id: process.env.STRIPE_CONNECT_CLIENT_ID!, scope: "read_write", state, redirect_uri: `${connectOrigin()}/api/stripe/callback` }).toString();
  const res = NextResponse.json({ url: url.toString() });
  res.cookies.set("stripe_connect_state", state, { httpOnly: true, secure: connectOrigin().startsWith("https:"), sameSite: "lax", path: "/api/stripe", maxAge: 600 });
  return res;
}
