import { NextResponse } from "next/server";
import { parseString } from "@fast-csv/parse";
import { prisma } from "@/lib/db";
import { requireTenant, rejectIfReadOnly } from "@/lib/tenant";
import { generateNumeroCerfa } from "@/lib/utils";

type Row = Record<string, string>;
function parse(text: string) {
  const delimiter = text.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  const rows: Row[] = [];
  return new Promise<Row[]>((resolve, reject) => {
    parseString(text, {
      delimiter,
      headers: (headers) => headers.map((h) => h?.trim().toLowerCase()),
      trim: true,
      ignoreEmpty: true,
    })
      .on("error", reject)
      .on("data", (row: Row) => rows.push(row))
      .on("end", () => resolve(rows));
  });
}
export async function POST(req: Request) {
  const t = await requireTenant();
  if (t instanceof NextResponse) return t;
  const blocked = rejectIfReadOnly(t);
  if (blocked) return blocked;
  const form = await req.formData(),
    file = form.get("file");
  const fail = (error: string) => NextResponse.json({ error }, { status: 400 });
  if (!(file instanceof File) || file.size > 2_000_000)
    return fail("Choisissez un CSV de moins de 2 Mo.");
  const rows = await parse(await file.text()).catch(() => null);
  if (!rows?.length || rows.length > 1000)
    return fail("CSV illisible ou vide. Maximum 1 000 lignes par import.");
  const tenantId = t.tenantId,
    preview = form.get("confirm") !== "yes";
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const used = new Set(
          (
            await tx.cerfa.findMany({
              where: { tenantId },
              select: { numeroCerfa: true },
            })
          ).map((c) => c.numeroCerfa),
        );
        const start =
          (
            await tx.association.findFirst({
              where: { tenantId },
              select: { cerfaSequence: true },
            })
          )?.cerfaSequence || 1;
        const errors: { row: number; message: string }[] = [],
          details: {
            numeroCerfa: string;
            donateur: string;
            montant: number;
          }[] = [];
        const next = new Map<number, number>(),
          seen = new Set<string>();
        const valid: {
          row: Row;
          dateDon: Date;
          montant: number;
          numeroCerfa: string;
          donateurId?: string;
        }[] = [];
        let skipped = 0;
        for (const [index, row] of rows.entries()) {
          const err = (message: string) =>
            errors.push({ row: index + 2, message });
          const raw = row.montant?.replace(",", ".") ?? "",
            montant = Number(raw),
            dateDon = new Date(row.date_don);
          if (
            !row.nom ||
            !/^\d+(\.\d{1,2})?$/.test(raw) ||
            !Number.isFinite(montant) ||
            montant <= 0 ||
            montant > 1e8
          ) {
            err("Nom ou montant invalide");
            continue;
          }
          if (
            !Number.isFinite(+dateDon) ||
            dateDon.toISOString().slice(0, 10) !== row.date_don
          ) {
            err("Date invalide (AAAA-MM-JJ)");
            continue;
          }
          if (
            !["virement", "cheque", "especes", "cb"].includes(row.mode_paiement)
          ) {
            err("Mode de paiement inconnu");
            continue;
          }
          if (row.type && !["particulier", "entreprise"].includes(row.type)) {
            err("Type inconnu");
            continue;
          }
          if (
            row.email &&
            !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(row.email)
          ) {
            err("Adresse e-mail invalide");
            continue;
          }
          let numeroCerfa = row.numero_cerfa;
          if (numeroCerfa && used.has(numeroCerfa)) {
            skipped++;
            continue;
          }
          const email = row.email?.toLowerCase() || null;
          const matches = await tx.donateur.findMany({
            where: {
              tenantId,
              type: row.type || "particulier",
              nom: { equals: row.nom, mode: "insensitive" },
              prenom: row.prenom || null,
              email: email ? { equals: email, mode: "insensitive" } : null,
            },
            select: { id: true },
            take: 2,
          });
          if (matches.length > 1) {
            err("Plusieurs fiches correspondent à ce donateur");
            continue;
          }
          const donateurId = matches[0]?.id;
          if (!numeroCerfa) {
            const fingerprint = JSON.stringify([
              row.nom,
              row.prenom,
              email,
              row.type,
              row.date_don,
              montant,
              row.mode_paiement,
            ]);
            if (
              seen.has(fingerprint) ||
              (donateurId &&
                (await tx.cerfa.findFirst({
                  where: {
                    tenantId,
                    donateurId,
                    dateDon,
                    montant,
                    modePaiement: row.mode_paiement,
                  },
                })))
            ) {
              err("Doublon possible. Précisez le numéro du reçu.");
              continue;
            }
            seen.add(fingerprint);
            const y = dateDon.getUTCFullYear();
            let n = next.get(y) ?? start;
            if (!next.has(y))
              for (const num of used)
                if (
                  num.startsWith("A" + y + "/") &&
                  /^A\d{4}\/\d{1,9}$/.test(num)
                )
                  n = Math.max(n, 1 + Number(num.split("/")[1]));
            do {
              numeroCerfa = generateNumeroCerfa(y, n++);
            } while (used.has(numeroCerfa));
            next.set(y, n);
          }
          used.add(numeroCerfa);
          valid.push({ row, dateDon, montant, numeroCerfa, donateurId });
          details.push({
            numeroCerfa,
            donateur: [row.prenom, row.nom].filter(Boolean).join(" "),
            montant,
          });
        }
        if (!preview && !errors.length) {
          const added = new Map<string, string>();
          for (const v of valid) {
            const { row, numeroCerfa, dateDon, montant } = v;
            const type = row.type || "particulier",
              email = row.email?.toLowerCase() || null;
            const identity = JSON.stringify([
              type,
              email,
              row.nom,
              row.prenom,
              row.adresse,
              row.code_postal,
              row.ville,
            ]);
            let donateurId = v.donateurId || added.get(identity);
            if (!donateurId) {
              const donor = await tx.donateur.create({
                data: {
                  tenantId,
                  type,
                  email,
                  nom: row.nom,
                  prenom: row.prenom || null,
                  raisonSociale: type === "entreprise" ? row.nom : null,
                  adresse: row.adresse || null,
                  codePostal: row.code_postal || null,
                  ville: row.ville || null,
                },
              });
              donateurId = donor.id;
              added.set(identity, donor.id);
            }
            await tx.cerfa.create({
              data: {
                tenantId,
                donateurId,
                numeroCerfa,
                dateDon,
                montant,
                modePaiement: row.mode_paiement,
              },
            });
          }
        }
        return {
          preview: preview || errors.length > 0,
          created: preview || errors.length ? 0 : valid.length,
          skipped,
          errors,
          details,
        };
      },
      { isolationLevel: "Serializable", timeout: 60000 },
    );
    return NextResponse.json(result);
  } catch {
    return fail(
      "Import interrompu. Aucune ligne enregistrée. Vérifiez le fichier puis relancez l’aperçu.",
    );
  }
}
