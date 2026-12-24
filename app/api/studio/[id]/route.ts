import { remind } from "@/lib/pledge-reminder";
import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { designFields } from "@/lib/collecte";
import { sendMail } from "@/lib/mailer";
import { getPublicBaseUrl } from "@/lib/public-url";
type Context = { params: Promise<{ id: string }> };
const json = NextResponse.json;
const fail = (error: string) => json({ error }, { status: 400 });
export async function GET(req: Request, { params }: Context) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const { id } = await params;
  const where = { id, tenantId: t.tenantId };
  if (new URL(req.url).searchParams.has("link"))
    return json(
      await prisma.lienPaiement.findFirst({
        where,
        select: { design: true, slug: true, titre: true },
      }),
    );
  const gala = await prisma.gala.findFirst({
    where,
    select: {
      titre: true,
      alias: true,
      design: true,
      couleurPrimaire: true,
      logoUrl: true,
      videoUrl: true,
      guests: { orderBy: { name: "asc" } },
      ambassadors: { include: { gifts: { select: { montant: true } } } },
      promesses: {
        select: {
          id: true,
          prenom: true,
          nom: true,
          email: true,
          dateRappel: true,
          montant: true,
          honore: true,
          rappelEnvoye: true,
        },
        orderBy: { dateRappel: "asc" },
      },
    },
  });
  if (!gala) return fail("Campagne introuvable");
  return json({
    ...gala,
    ambassadors: gala.ambassadors.map(({ gifts, ...a }) => ({
      ...a,
      total: gifts.reduce((n, g) => n + g.montant, 0),
    })),
  });
}
export async function POST(req: Request, { params }: Context) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const blocked = rejectIfReadOnly(t);
  if (blocked) return blocked;
  const { id } = await params;
  const where = { id, tenantId: t.tenantId };
  const b = await req.json();
  const name = String(b.name || "")
    .trim()
    .slice(0, 80);
  const email = String(b.email || "")
    .trim()
    .toLowerCase();
  const design = designFields(b.design || {});
  const ok = () => json({ ok: true });
  const base = getPublicBaseUrl();
  try {
    if (b.action === "link") {
      await prisma.lienPaiement.update({ where, data: { design } });
      return ok();
    }
    const gala = await prisma.gala.findFirst({ where });
    if (!gala) return fail("Campagne introuvable");
    if (b.action === "design") {
      const alias = String(b.alias || "")
        .toLowerCase()
        .trim();
      if (alias && !/^[a-z0-9-]{3,60}$/.test(alias))
        return fail("Utilisez 3 à 60 lettres, chiffres ou tirets.");
      await prisma.gala.update({
        where,
        data: {
          alias: alias || null,
          design: {
            reminders: b.design?.reminders === "on",
            impacts: design.impacts,
            sponsors: design.sponsors,
            thanks: design.thanks,
          },
          logoUrl: design.cover || null,
          videoUrl: design.video || null,
          couleurPrimaire: design.tone,
        },
      });
      return ok();
    }
    if (b.action === "amb" && name && Number.isFinite(+b.goal) && +b.goal > 0) {
      await prisma.ambassador.create({
        data: { galaId: id, name, goal: +b.goal },
      });
      return ok();
    }
    if (
      b.action === "guest" &&
      name &&
      /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)
    ) {
      await prisma.guest.create({
        data: {
          name,
          email,
          galaId: id,
          token: randomBytes(24).toString("hex"),
        },
      });
      return ok();
    }
    if (!b.id || typeof b.id !== "string")
      return fail("Informations incomplètes.");
    const scope = { id: b.id, galaId: id };
    if (
      b.action === "seat" &&
      (!b.seat || /^([1-9]|[1-9]\d)-(10|[1-9])$/.test(b.seat))
    ) {
      await prisma.guest.update({
        where: scope,
        data: { seat: b.seat || null },
      });
      return ok();
    }
    if (b.action === "arrival") {
      await prisma.guest.update({
        where: { ...scope, status: "confirmé" },
        data: { arrived: !!b.arrived },
      });
      return ok();
    }
    if (b.action === "invite") {
      const guest = await prisma.guest.findFirstOrThrow({ where: scope });
      await sendMail({
        to: guest.email,
        subject: "Invitation au gala",
        html: `<p>Merci de confirmer votre présence.</p><a href="${base}/invitation/${guest.token}">Voir mon invitation et mon billet</a>`,
      });
      return ok();
    }
    if (b.action === "paid") {
      await prisma.promesseDon.update({
        where: scope,
        data: { honore: !!b.paid },
      });
      return ok();
    }
    if (b.action === "remind") {
      if (!(await remind(b.id, id)))
        return fail(
          "Vérifiez l’adresse, la campagne et le statut de la promesse.",
        );
      return ok();
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2002")
      return fail("Ce lien, cette adresse ou cette place est déjà utilisé.");
    return fail(
      "Opération impossible. Vérifiez vos données et la configuration e-mail.",
    );
  }
  return fail("Données invalides");
}
