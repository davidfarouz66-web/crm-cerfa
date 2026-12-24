import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { z } from "zod";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const ro = rejectIfReadOnly(t);
  if (ro) return ro;
  const { id } = await params;
  const result = z
    .object({
      body: z.string().trim().max(2000),
      tags: z.string().max(300),
      date: z.union([z.literal(""), z.iso.date()]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!result.success)
    return Response.json({ error: "Vérifiez les champs." }, { status: 400 });
  const { body, tags, date } = result.data;
  const tenantId = t.tenantId;
  const donor = await prisma.donateur.findFirst({
    where: { tenantId, id },
    select: { id: true },
  });
  if (!donor) return Response.json({ error: "Introuvable" }, { status: 404 });
  await prisma.donateur.update({
    where: { id, tenantId },
    data: {
      tags: Array.from(
        new Set(
          tags
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ),
      nextContact: date ? new Date(date) : null,
      interactions: body ? { create: { tenantId, body } } : undefined,
    },
  });
  return Response.json({ ok: true });
}
