"use client";

import StripeConnectPanel from "@/components/StripeConnectPanel";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Copy, CreditCard, ExternalLink, Link2, Loader2, Plus, Repeat2, ToggleLeft, ToggleRight } from "lucide-react";
import { CANONICAL_PUBLIC_ORIGIN } from "@/lib/public-url";

type PaymentLink = {
  id: string; titre: string; description: string | null; slug: string; actif: boolean;
  donPonctuelActif: boolean; donMensuelActif: boolean; totalCollecte: number;
  _count: { dons: number };
};

export default function PaymentLinksPage() {
  const [links, setLinks] = useState<PaymentLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ titre: "Lien de don libre", description: "", donPonctuelActif: true, donMensuelActif: true });

  async function load() {
    const response = await fetch("/api/liens-paiement");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Chargement impossible");
    setLinks(data);
  }

  useEffect(() => {
    fetch("/api/liens-paiement")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Chargement impossible");
        return data;
      })
      .then(setLinks)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault(); setCreating(true); setError("");
    try {
      const response = await fetch("/api/liens-paiement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Création impossible");
      await load(); setShowForm(false); setForm({ titre: "Lien de don libre", description: "", donPonctuelActif: true, donMensuelActif: true });
    } catch (e) { setError(e instanceof Error ? e.message : "Création impossible"); }
    finally { setCreating(false); }
  }

  async function toggle(link: PaymentLink) {
    const response = await fetch(`/api/liens-paiement/${link.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actif: !link.actif }) });
    if (response.ok) setLinks((items) => items.map((item) => item.id === link.id ? { ...item, actif: !item.actif } : item));
  }

  function copy(link: PaymentLink) {
    navigator.clipboard.writeText(`${CANONICAL_PUBLIC_ORIGIN}/don/${link.slug}`);
    setCopied(link.id); setTimeout(() => setCopied(null), 1800);
  }

  const euro = (value: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(value);

  return <div className="mx-auto max-w-6xl p-4 md:p-8">
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><Link2 size={21} /></div><div><h1 className="text-2xl font-bold text-slate-900">Liens de paiement</h1><p className="mt-1 text-sm text-slate-500">Acceptez les dons ponctuels ou mensuels sans créer de campagne.</p></div></div>
      <button onClick={() => setShowForm(!showForm)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"><Plus size={17} /> Créer un lien</button>
    </div>

    <div className="mb-5"><StripeConnectPanel linksPage /></div>
    {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {showForm && <form onSubmit={create} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold text-slate-900">Nouveau lien libre</h2><p className="mt-1 text-sm text-slate-500">Le donateur choisira lui-même son montant.</p>
      <div className="mt-5 grid gap-4"><label className="text-sm font-semibold text-slate-700">Titre<input required value={form.titre} onChange={(e) => setForm({ ...form, titre: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:ring-2 focus:ring-brand-500" /></label><label className="text-sm font-semibold text-slate-700">Message facultatif<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Un court message visible par le donateur" className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:ring-2 focus:ring-brand-500" /></label></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4"><input type="checkbox" checked={form.donPonctuelActif} onChange={(e) => setForm({ ...form, donPonctuelActif: e.target.checked })} className="h-5 w-5" /><CreditCard className="text-brand-600" size={19} /><span><b className="block text-sm text-slate-800">Don ponctuel</b><span className="text-xs text-slate-500">Un seul paiement</span></span></label><label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4"><input type="checkbox" checked={form.donMensuelActif} onChange={(e) => setForm({ ...form, donMensuelActif: e.target.checked })} className="h-5 w-5" /><Repeat2 className="text-brand-600" size={19} /><span><b className="block text-sm text-slate-800">Don mensuel</b><span className="text-xs text-slate-500">Abonnement Stripe mensuel</span></span></label></div>
      <div className="mt-5 flex gap-3"><button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600">Annuler</button><button disabled={creating} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{creating && <Loader2 size={16} className="animate-spin" />} Créer et obtenir le lien</button></div>
    </form>}

    {loading ? <div className="flex justify-center py-20"><Loader2 className="animate-spin text-brand-600" /></div> : links.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><Link2 className="mx-auto text-slate-300" size={38} /><p className="mt-3 font-semibold text-slate-700">Aucun lien de paiement</p><p className="mt-1 text-sm text-slate-500">Créez-en un pour répondre rapidement à une demande de don.</p></div> : <div className="grid gap-4 lg:grid-cols-2">{links.map((link) => <article key={link.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2"><h2 className="font-bold text-slate-900">{link.titre}</h2><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${link.actif ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{link.actif ? "Actif" : "Désactivé"}</span></div>{link.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{link.description}</p>}</div><button onClick={() => toggle(link)} title={link.actif ? "Désactiver" : "Activer"} className="text-slate-500">{link.actif ? <ToggleRight size={30} className="text-emerald-600" /> : <ToggleLeft size={30} />}</button></div>
      <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Collecté</p><p className="mt-1 font-bold text-slate-900">{euro(link.totalCollecte)}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Paiements</p><p className="mt-1 font-bold text-slate-900">{link._count.dons}</p></div></div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">{link.donPonctuelActif && <span className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700">Ponctuel</span>}{link.donMensuelActif && <span className="rounded-full bg-brand-50 px-2.5 py-1 font-semibold text-brand-700">Mensuel</span>}</div>
      <Link href={"/studio/"+link.id+"?link=1"} className="block text-sm mt-4 font-bold text-teal-700">Personnaliser la page →</Link><div className="mt-5 flex gap-2"><button onClick={() => copy(link)} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white">{copied === link.id ? <Check size={16} /> : <Copy size={16} />}{copied === link.id ? "Copié" : "Copier le lien"}</button><a href={`${CANONICAL_PUBLIC_ORIGIN}/don/${link.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-3 text-slate-600" title="Ouvrir"><ExternalLink size={17} /></a></div>
    </article>)}</div>}
  </div>;
}
