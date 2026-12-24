import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
type Context = { params: Promise<{ token: string }> };
export async function GET(_: Request, { params }: Context) {
  const { token } = await params;
  const guest = await prisma.guest.findUnique({
    where: { token },
    select: {
      name: true,
      status: true,
      seat: true,
      arrived: true,
      gala: { select: { titre: true, lieu: true, dateEvenement: true } },
    },
  });
  return NextResponse.json(guest, {
    status: guest ? 200 : 404,
    headers: { "Cache-Control": "no-store" },
  });
}
export async function POST(req: Request, { params }: Context) {
  const { token } = await params;
  const { accept } = await req.json();
  if (typeof accept !== "boolean") return new Response(null, { status: 400 });
  const result = await prisma.guest.updateMany({
    where: { token, arrived: false },
    data: {
      status: accept ? "confirmé" : "décliné",
      seat: accept ? undefined : null,
    },
  });
  return new Response(null, { status: result.count ? 200 : 409 });
}
