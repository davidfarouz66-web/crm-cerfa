import { processDue } from "@/lib/campaign-mail";
import { prisma } from "@/lib/db";
import { remind } from "@/lib/pledge-reminder";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const key = process.env.CRON_SECRET;
  if (!key || req.headers.get("authorization") !== "Bearer " + key)
    return new Response(null, { status: 401 });
  const date = new Date(
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(
      new Date(),
    ) + "T00:00:00Z",
  );
  const due = await prisma.promesseDon.findMany({
    where: {
      gala: {
        actif: true,
        promesseEnabled: true,
        design: { path: ["reminders"], equals: true },
      },
      email: { not: null },
      dateRappel: { lte: date },
      honore: false,
      rappelEnvoye: false,
    },
    select: { id: true, galaId: true },
    orderBy: { dateRappel: "asc" },
    take: 100,
  });
  let sent = 0,
    failed = 0;
  for (const p of due) {
    try {
      if (await remind(p.id, p.galaId, true)) sent++;
      else failed++;
    } catch {
      failed++;
    }
  }
  return Response.json(
    { sent, failed, campaigns: await processDue() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
