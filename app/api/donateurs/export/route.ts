export const dynamic = "force-dynamic";

import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";

const headers = ["Type", "Civilité", "Prénom", "Nom", "Raison sociale", "Email", "Téléphone", "Adresse", "Code postal", "Ville", "Pays", "Consentement prospection", "Opposition prospection", "Créé le"];

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET(req: Request) {
  const tenant = await requireTenant();
  if (tenant instanceof NextResponse) return tenant;
  const format = new URL(req.url).searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const donors = await prisma.donateur.findMany({ where: { tenantId: tenant.tenantId }, orderBy: { nom: "asc" } });
  const rows = donors.map((donor) => [
    donor.type, donor.civilite, donor.prenom, donor.nom, donor.raisonSociale, donor.email,
    donor.telephone, donor.adresse, donor.codePostal, donor.ville, donor.pays,
    donor.consentementProspection ? "Oui" : "Non", donor.oppositionProspection ? "Oui" : "Non",
    donor.createdAt.toLocaleDateString("fr-FR"),
  ]);

  if (format === "csv") {
    const csv = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
    return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="donateurs-trouma-pro.csv"' } });
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Donateurs");
  sheet.addRow(headers);
  rows.forEach((row) => sheet.addRow(row));
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: "A1", to: "N1" };
  sheet.columns.forEach((column, index) => { column.width = [14, 10, 18, 22, 24, 30, 18, 32, 14, 20, 14, 22, 20, 14][index]; });
  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(buffer, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="donateurs-trouma-pro.xlsx"' } });
}
