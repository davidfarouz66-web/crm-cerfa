import { NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mailer";
import { downloadPDF } from "@/lib/storage";
import { checkRateLimit, requestIp } from "@/lib/rate-limit";

const cookie = "trouma-donateur";
const headers = { "Cache-Control": "private, no-store" };
const json = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers });
const sessionHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function digest(email: string, code: string) {
  return createHmac("sha256", process.env.NEXTAUTH_SECRET!)
    .update("donor:" + email + ":" + code)
    .digest("hex");
}

export async function POST(req: NextRequest) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({}, 403);
  const body = await req.json().catch(() => null);
  if (body?.action === "logout") {
    await prisma.donorAccess.updateMany({
      where: { session: sessionHash(req.cookies.get(cookie)?.value || "") },
      data: { session: null, expires: null },
    });
    const response = json({});
    response.cookies.delete(cookie);
    return response;
  }
  const email = String(body?.email || "")
    .trim()
    .toLowerCase();
  if (
    !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
    email.length > 254
  )
    return json({ error: "Adresse e-mail invalide." }, 400);
  const now = new Date();
  const limit = () =>
    json({ error: "Trop de demandes. Patientez quelques minutes." }, 429);
  if (!checkRateLimit("portal:" + requestIp(req.headers), 40, 600000).allowed)
    return limit();
  if (body.action === "request") {
    if (!checkRateLimit("send:" + email, 5, 900000).allowed) return limit();
    const code = String(randomInt(100000, 1000000));
    const challenge = digest(email, code);
    const until = new Date(Date.now() + 600000);
    // One active code per address, independently of the number of server processes.
    const writes =
      await prisma.$executeRaw`INSERT INTO "DonorAccess" ("email","challenge","until","sent") VALUES (${email},${challenge},${until},${now})
       ON CONFLICT ("email") DO UPDATE SET "challenge"=EXCLUDED."challenge","until"=EXCLUDED."until","sent"=EXCLUDED."sent","attempts"=0
       WHERE "DonorAccess"."sent" < ${new Date(Date.now() - 60000)}`;
    if (!writes)
      return json(
        {
          error:
            "Un code vient d’être demandé. Attendez une minute avant de réessayer.",
        },
        429,
      );
    try {
      await sendMail({
        to: email,
        subject: "Votre code Trouma Pro",
        html: `<h2>Mon espace donateur</h2><p>Votre code à usage unique est <strong>${code}</strong>.</p><p>Il expire dans 10 minutes. Ne le communiquez à personne. Ignorez ce message si vous n’avez pas demandé ce code.</p>`,
      });
    } catch {
      return json(
        { error: "Envoi indisponible. Réessayez dans une minute." },
        503,
      );
    }
    return json({ sent: true });
  }
  if (body.action !== "verify" || !/^\d{6}$/.test(body.code))
    return json({ error: "Saisissez les six chiffres." }, 400);
  const token = randomBytes(32).toString("hex");
  const valid = { email, until: { gt: now }, attempts: { lt: 5 } };
  const result = await prisma.donorAccess.updateMany({
    where: { ...valid, challenge: digest(email, body.code) },
    data: {
      challenge: "",
      until: now,
      session: sessionHash(token),
      expires: new Date(Date.now() + 1800000),
    },
  });
  if (!result.count) {
    await prisma.donorAccess.updateMany({
      where: valid,
      data: { attempts: { increment: 1 } },
    });
    return json(
      {
        error:
          "Code incorrect ou expiré. Demandez un nouveau code après cinq essais.",
      },
      401,
    );
  }
  const response = json({ ok: true });
  response.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 1800,
  });
  return response;
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get(cookie)?.value;
  const viewer =
    token &&
    (await prisma.donorAccess.findFirst({
      where: { session: sessionHash(token), expires: { gt: new Date() } },
      select: { email: true },
    }));
  if (!viewer) return json({ error: "Connexion requise" }, 401);
  const id = req.nextUrl.searchParams.get("pdf");
  const rows = await prisma.cerfa.findMany({
    where: {
      id: id || undefined,
      status: "actif",
      pdfPath: { not: null },
      donateur: { email: { equals: viewer.email, mode: "insensitive" } },
    },
    select: {
      id: true,
      numeroCerfa: true,
      dateDon: true,
      montant: true,
      tenantId: true,
      pdfPath: true,
      donateur: { select: { tenantId: true } },
    },
    orderBy: { dateDon: "desc" },
  });
  const receipts = rows.filter((r) => r.donateur.tenantId === r.tenantId);
  if (id) {
    const row = receipts[0];
    const file = row?.pdfPath?.match(/^\/api\/pdf\/([\w.-]+\.pdf)$/)?.[1];
    if (
      !file ||
      file !== row.tenantId + "-" + row.numeroCerfa.replace("/", "-") + ".pdf"
    )
      return json({ error: "Reçu indisponible" }, 404);
    try {
      const data = await downloadPDF(file);
      return new NextResponse(Buffer.from(data), {
        headers: {
          ...headers,
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="CERFA-' +
            row.numeroCerfa.replace(/[^\w-]/g, "-") +
            '.pdf"',
        },
      });
    } catch {
      return json({ error: "Document indisponible" }, 404);
    }
  }
  const links = await prisma.lienPaiement.findMany({
    where: {
      tenantId: { in: receipts.map((r) => r.tenantId) },
      actif: true,
      donPonctuelActif: true,
    },
    select: { tenantId: true, slug: true, titre: true },
    orderBy: { createdAt: "desc" },
  });
  const names = await prisma.association.findMany({
    where: { tenantId: { in: receipts.map((r) => r.tenantId) } },
    select: { tenantId: true, nom: true },
  });
  return json({
    email: viewer.email,
    receipts: receipts.map((r) => ({
      id: r.id,
      number: r.numeroCerfa,
      links: links
        .filter((l) => l.tenantId === r.tenantId)
        .map(({ slug, titre }) => ({ slug, titre })),
      date: r.dateDon,
      amount: r.montant,
      association:
        names.find((n) => n.tenantId === r.tenantId)?.nom || "Association",
    })),
  });
}
