import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireTenant } from "@/lib/tenant";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { formatDate, formatMontant } from "@/lib/utils";
export default async function Page() {
  const t = await requireTenant();
  if (t instanceof NextResponse) redirect("/login");
  const { tenantId } = t;
  const [alerts, promises, contacts, donors, libres, galas] = await Promise.all(
    [
      prisma.paymentAlert.findMany({
        where: { tenantId, reviewedAt: null },
        orderBy: { createdAt: "desc" },
      }),
      prisma.promesseDon.findMany({
        where: { gala: { tenantId }, honore: false },
        include: { gala: { select: { titre: true } } },
        orderBy: { dateRappel: "asc" },
      }),
      prisma.donateur.findMany({
        where: { tenantId, nextContact: { not: null } },
        orderBy: { nextContact: "asc" },
      }),
      prisma.donateur.findMany({
        where: { tenantId, email: { not: null } },
        select: { id: true, email: true, nom: true, prenom: true },
      }),
      prisma.donLibre.findMany({
        where: { tenantId, statut: "paye" },
        select: {
          id: true,
          createdAt: true,
          montant: true,
          cerfaId: true,
          frequence: true,
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.donGala.findMany({
        where: {
          gala: { tenantId },
          OR: [
            { stripePaymentId: { not: null } },
            { gocardlessPaymentId: { not: null } },
          ],
        },
        select: {
          id: true,
          createdAt: true,
          montant: true,
          cerfaId: true,
          gala: { select: { titre: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ],
  );
  const groups = new Map<string, typeof donors>();
  for (const d of donors) {
    const key = d.email?.trim().toLowerCase();
    if (key) groups.set(key, [...(groups.get(key) || []), d]);
  }
  const repeated = [...groups].filter(([, list]) => list.length > 1);
  return (
    <main className="p-4 md:p-8 space-y-5 max-w-5xl">
      <Link href="/dashboard" className="text-teal-800">
        ← Tableau de bord
      </Link>
      <h1 className="text-2xl font-bold">À suivre</h1>
      <section className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="font-bold">Alertes de paiement · {alerts.length}</h2>
        <p className="text-sm">
          Vérifiez chaque événement auprès du prestataire avant de corriger un
          reçu. Aucun reçu n’est annulé automatiquement.
        </p>
        {alerts.map((a) => (
          <div className="break-all" key={a.kind + a.reference}>
            {formatDate(a.createdAt)} · {a.kind} ·{" "}
            {formatMontant(a.cents / 100)} · {a.reference}{" "}
            {a.receiptId && (
              <Link className="underline" href={"/cerfa/" + a.receiptId}>
                Vérifier le reçu
              </Link>
            )}
          </div>
        ))}
      </section>
      <section className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="font-bold">
          30 derniers paiements en ligne · toutes années
        </h2>
        {[...libres, ...galas]
          .sort((a, b) => +b.createdAt - +a.createdAt)
          .slice(0, 30)
          .map((g) => (
            <p key={g.id}>
              {formatDate(g.createdAt)} ·{" "}
              {"gala" in g ? g.gala.titre : g.frequence} ·{" "}
              {formatMontant(g.montant)}{" "}
              {g.cerfaId ? (
                <Link className="underline" href={"/cerfa/" + g.cerfaId}>
                  Reçu →
                </Link>
              ) : (
                "Sans reçu lié"
              )}
            </p>
          ))}
      </section>
      <section className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="font-bold">Prochains contacts · {contacts.length}</h2>
        {contacts.map((c) => (
          <Link
            className="block border-t border-slate-100 pt-3"
            key={c.id}
            href={"/donateurs/" + c.id}
          >
            {formatDate(c.nextContact!)} · {c.prenom} {c.nom} ·{" "}
            {c.tags.join(" · ")} →
          </Link>
        ))}
      </section>
      <section className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="font-bold">Promesses en attente · {promises.length}</h2>
        {promises.map((p) => (
          <Link
            key={p.id}
            className="block border-t border-slate-100 pt-3"
            href={"/studio/" + p.galaId + "#Promesses"}
          >
            {formatDate(p.dateRappel)} · {p.gala.titre} · {p.prenom} {p.nom} ·{" "}
            {formatMontant(p.montant)} ·{" "}
            {p.rappelEnvoye ? "Rappel envoyé" : "À vérifier"} →
          </Link>
        ))}
      </section>
      <section className="bg-white rounded-2xl p-5 space-y-3">
        <h2 className="font-bold">Adresses partagées · {repeated.length}</h2>
        <p className="text-sm">
          Vérifiez les homonymes et les familles avant de modifier une fiche.
        </p>
        {repeated.map(([email, list]) => (
          <div key={email} className="break-all">
            {email} ·{" "}
            {list.map((d, i) => (
              <Link
                className="underline mr-3"
                key={d.id}
                href={"/donateurs/" + d.id}
              >
                {d.prenom} {d.nom} ({i + 1})
              </Link>
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}
