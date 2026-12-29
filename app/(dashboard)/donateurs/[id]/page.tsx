import FollowUp from "@/components/FollowUp";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  FilePlus,
  Download,
  Mail,
  Phone,
  MapPin,
  CheckCircle,
  Clock,
} from "lucide-react";
import { formatMontant, formatDate } from "@/lib/utils";
import { requireTenant } from "@/lib/tenant";
import { NextResponse } from "next/server";
import { redirect } from "next/navigation";

const modeLabel: Record<string, string> = {
  virement: "Virement",
  cheque: "Chèque",
  especes: "Espèces",
  cb: "CB",
};

export default async function DonateurPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await requireTenant();
  if (t instanceof NextResponse) redirect("/login");
  const { id } = await params;
  const donateur = await prisma.donateur.findFirst({
    where: { id, tenantId: t.tenantId },
    include: {
      interactions: {
        where: { tenantId: t.tenantId },
        orderBy: { createdAt: "desc" },
      },
      cerfas: { where: { tenantId: t.tenantId }, orderBy: { dateDon: "desc" } },
    },
  });
  if (!donateur) notFound();

  const actifs = donateur.cerfas.filter((c) => c.status === "actif");
  const totalDons = actifs.reduce(
    (s: number, c: { montant: number }) => s + c.montant,
    0,
  );
  const nom =
    donateur.type === "entreprise"
      ? donateur.raisonSociale || donateur.nom
      : `${donateur.prenom || ""} ${donateur.nom}`.trim();

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      <div className="flex items-center gap-2 md:gap-3 mb-6">
        <Link
          href="/donateurs"
          className="p-2 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
        >
          <ArrowLeft size={20} className="text-slate-600" />
        </Link>
        <h1 className="text-lg md:text-2xl font-bold text-slate-800 flex-1 truncate">
          {nom}
        </h1>
        <Link
          href={`/donateurs/${donateur.id}/edit`}
          className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors shrink-0"
        >
          <Pencil size={14} />{" "}
          <span className="hidden sm:inline">Modifier</span>
        </Link>
        <Link
          href={`/cerfa/nouveau?donateurId=${donateur.id}`}
          className="flex items-center gap-1.5 px-3 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 transition-colors shrink-0"
        >
          <FilePlus size={14} /> <span className="hidden sm:inline">CERFA</span>
          <span className="sm:hidden">+CERFA</span>
        </Link>
      </div>

      {/* Infos donateur */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 mb-6">
        <div className="flex items-start gap-4">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white text-xl font-bold ${
              donateur.type === "entreprise" ? "bg-brand-500" : "bg-brand-500"
            }`}
          >
            {nom.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 grid sm:grid-cols-2 gap-3">
            <div>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                {donateur.type === "entreprise" ? "Entreprise" : "Particulier"}
              </span>
            </div>
            {donateur.email && (
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Mail size={14} className="text-slate-400" />
                {donateur.email}
              </div>
            )}
            {donateur.telephone && (
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Phone size={14} className="text-slate-400" />
                {donateur.telephone}
              </div>
            )}
            {(donateur.adresse || donateur.ville) && (
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <MapPin size={14} className="text-slate-400" />
                {[donateur.adresse, donateur.codePostal, donateur.ville]
                  .filter(Boolean)
                  .join(", ")}
              </div>
            )}
          </div>
        </div>
        {donateur.notes && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-1">Notes</p>
            <p className="text-sm text-slate-600">{donateur.notes}</p>
          </div>
        )}
      </div>

      <section className="bg-white rounded-2xl mb-5 p-5 space-y-4">
        <h2 className="font-semibold">Suivi et échanges</h2>
        {!t.isReadOnly && (
          <FollowUp
            id={id}
            date={donateur.nextContact?.toISOString().slice(0, 10) || ""}
            tags={donateur.tags}
          />
        )}
        {donateur.interactions.map((item) => (
          <p
            className="text-sm whitespace-pre-wrap break-words border-t border-slate-100 pt-3"
            key={item.id}
          >
            {formatDate(item.createdAt)} · {item.body}
          </p>
        ))}
      </section>
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-2xl p-4 md:p-5 shadow-sm border border-slate-100 text-center">
          <p className="text-xl md:text-2xl font-bold text-slate-800">
            {actifs.length}
          </p>
          <p className="text-sm text-slate-500 mt-1">CERFA actifs</p>
        </div>
        <div className="bg-white rounded-2xl p-4 md:p-5 shadow-sm border border-slate-100 text-center">
          <p className="text-xl md:text-2xl font-bold text-brand-600 truncate">
            {formatMontant(totalDons)}
          </p>
          <p className="text-sm text-slate-500 mt-1">Total des reçus actifs</p>
        </div>
      </div>

      <div className="mb-5 text-sm bg-teal-50 p-4 rounded-xl text-teal-900">
        Moyenne par reçu ·{" "}
        {actifs.length ? formatMontant(totalDons / actifs.length) : "—"}
        <br />
        Dernier don avec reçu actif ·{" "}
        {actifs.length ? formatDate(actifs[0].dateDon) : "—"}
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100">
        <div className="p-5 border-b border-slate-100">
          <h2 className="font-semibold text-slate-700">Historique des CERFA</h2>
        </div>
        <div className="divide-y divide-slate-50">
          {donateur.cerfas.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between p-3 md:p-4 gap-2"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm text-slate-800 truncate">
                  {c.numeroCerfa} {c.status !== "actif" && "· Annulé"}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {formatDate(c.dateDon)} ·{" "}
                  {modeLabel[c.modePaiement] || c.modePaiement}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <p className="font-semibold text-slate-800 text-sm">
                  {formatMontant(c.montant)}
                </p>
                {c.sentAt ? (
                  <span className="hidden sm:flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <CheckCircle size={11} /> Envoyé
                  </span>
                ) : (
                  <span className="hidden sm:flex items-center gap-1 text-xs font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                    <Clock size={11} /> Non envoyé
                  </span>
                )}
                {c.pdfPath && (
                  <a
                    href={c.pdfPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-brand-50 text-brand-600 hover:bg-brand-100 transition-colors"
                  >
                    <Download size={14} />
                  </a>
                )}
              </div>
            </div>
          ))}
          {donateur.cerfas.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-sm">
              Aucun CERFA pour ce donateur.
              <br />
              <Link
                href={`/cerfa/nouveau?donateurId=${donateur.id}`}
                className="text-brand-600 mt-1 inline-block hover:underline"
              >
                Créer un CERFA →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
