import { prisma } from "./db";
import type { Prisma } from "@prisma/client";
import { periode } from "./periode";
import type { Segment } from "./segments";

export function bySegment(
  tenantId: string,
  key: Segment,
  now = new Date(),
): Prisma.DonateurWhereInput {
  const y = now.getUTCFullYear(),
    active = { tenantId, status: "actif" };
  const current = { ...active, dateDon: periode(y) };
  const since = new Date(now);
  since.setUTCMonth(since.getUTCMonth() - 6, 1);
  since.setUTCDate(
    Math.min(
      now.getUTCDate(),
      new Date(
        Date.UTC(since.getUTCFullYear(), since.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  );
  switch (key) {
    case "active":
      return { cerfas: { some: current } };
    case "lost":
      return {
        cerfas: { some: { ...active, dateDon: periode(y - 1) }, none: current },
      };
    case "dormant":
      return {
        cerfas: { some: active, none: { ...active, dateDon: { gte: since } } },
      };
    case "never":
      return { cerfas: { none: active } };
    case "company":
      return { type: "entreprise" };
    case "individual":
      return { type: "particulier" };
    case "all":
      return {};
  }
}
export async function audience(tenantId: string, key: Segment) {
  const where = { tenantId, email: { not: null } };
  const select = {
    id: true,
    type: true,
    prenom: true,
    nom: true,
    raisonSociale: true,
    email: true,
  };
  const [donors, excluded] = await prisma.$transaction([
    prisma.donateur.findMany({
      where: {
        ...where,
        ...bySegment(tenantId, key),
        oppositionProspection: false,
      },
      select,
      orderBy: { id: "asc" },
    }),
    prisma.donateur.findMany({
      where: {
        ...where,
        OR: [
          { oppositionProspection: true },
          ...(["lost", "dormant", "never"].includes(key)
            ? [{ NOT: bySegment(tenantId, key) }]
            : []),
        ],
      },
      select: { email: true },
    }),
  ]);
  const blocked = new Set(excluded.map((d) => d.email?.trim().toLowerCase()));
  const unique = new Map<string, (typeof donors)[number]>();
  for (const d of donors) {
    const email = d.email?.trim().toLowerCase();
    if (
      email &&
      /^[^\s<>,;@]+@[^\s<>,;@]+\.[^\s<>,;@]+$/.test(email) &&
      !blocked.has(email)
    )
      unique.set(email, { ...d, email });
  }
  return [...unique.values()];
}
