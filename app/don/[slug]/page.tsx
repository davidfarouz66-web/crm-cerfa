"use client";

import Image from "next/image";
import { use, useEffect, useState } from "react";
import { Building2, CreditCard, FileCheck2, Heart, Loader2, LockKeyhole, Repeat2, ShieldCheck, UserRound } from "lucide-react";

type LinkData = {
  titre: string;
  description: string | null;
  donPonctuelActif: boolean;
  donMensuelActif: boolean;
  paiementDisponible: boolean;
  recuFiscalDisponible: boolean;
  association: { nom: string; logoUrl: string | null };
};

const amounts = [20, 50, 100, 200];
const inputClass = "mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:ring-2 focus:ring-blue-500";

export default function FreeDonationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [data, setData] = useState<LinkData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState("50");
  const [frequency, setFrequency] = useState<"ponctuel" | "mensuel">("ponctuel");
  const [form, setForm] = useState({
    type: "particulier", civilite: "M", prenom: "", nom: "", raisonSociale: "",
    formeJuridique: "", siret: "", email: "", telephone: "", adresse: "",
    codePostal: "", ville: "", pays: "France",
  });

  useEffect(() => {
    fetch(`/api/don/${slug}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error);
        return payload;
      })
      .then((payload) => {
        setData(payload);
        if (!payload.donPonctuelActif && payload.donMensuelActif) setFrequency("mensuel");
      })
      .catch((reason) => setError(reason.message || "Lien indisponible"));
  }, [slug]);

  function field(name: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function checkout(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/don/${slug}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ montant: amount, frequence: frequency, ...form }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.url) throw new Error(payload.error || "Paiement impossible");
      window.location.href = payload.url;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Paiement impossible");
      setLoading(false);
    }
  }

  if (error && !data) return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5"><div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center text-red-700 shadow-sm"><Heart className="mx-auto mb-3" />{error}</div></main>;
  if (!data) return <main className="flex min-h-screen items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-blue-600" /></main>;

  return <main className="min-h-screen bg-[radial-gradient(circle_at_top,#dbeafe_0,#f8fafc_42%)] px-4 py-8 sm:py-14">
    <div className="mx-auto max-w-2xl">
      <header className="mb-6 text-center">
        {data.association.logoUrl
          ? <Image unoptimized src={data.association.logoUrl} alt={data.association.nom} width={76} height={76} className="mx-auto mb-3 h-16 w-16 rounded-2xl object-contain" />
          : <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg"><Heart size={30} /></div>}
        <p className="text-sm font-bold uppercase tracking-wide text-blue-700">{data.association.nom}</p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-950">{data.titre}</h1>
        {data.description && <p className="mx-auto mt-3 max-w-lg leading-relaxed text-slate-600">{data.description}</p>}
      </header>

      <form onSubmit={checkout} className="rounded-3xl border border-white bg-white p-5 shadow-xl shadow-blue-950/10 sm:p-7">
        <h2 className="text-lg font-extrabold text-slate-900">Votre don</h2>
        {data.donPonctuelActif && data.donMensuelActif && <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button type="button" onClick={() => setFrequency("ponctuel")} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm font-bold ${frequency === "ponctuel" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}><CreditCard size={17} /> Une fois</button>
          <button type="button" onClick={() => setFrequency("mensuel")} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm font-bold ${frequency === "mensuel" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500"}`}><Repeat2 size={17} /> Chaque mois</button>
        </div>}
        <div className="mt-5 grid grid-cols-4 gap-2">{amounts.map((value) => <button type="button" key={value} onClick={() => setAmount(String(value))} className={`min-h-12 rounded-xl border-2 text-sm font-extrabold ${amount === String(value) ? "border-blue-600 bg-blue-600 text-white" : "border-blue-100 bg-blue-50 text-blue-950"}`}>{value} €</button>)}</div>
        <label className="mt-3 block text-sm font-semibold text-slate-700">Autre montant<div className="relative mt-2"><input required type="number" min="1" max="1000000" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-10 text-lg font-bold outline-none focus:ring-2 focus:ring-blue-500" /><span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-slate-400">€</span></div></label>

        <div className="my-6 border-t border-slate-100" />
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-extrabold text-slate-900">Informations du donateur</h2><p className="mt-1 text-xs text-slate-500">Ces informations permettent d’établir votre reçu fiscal.</p></div><FileCheck2 className="shrink-0 text-emerald-600" size={25} /></div>
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button type="button" onClick={() => field("type", "particulier")} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold ${form.type === "particulier" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}><UserRound size={16} /> Particulier</button>
          <button type="button" onClick={() => field("type", "entreprise")} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold ${form.type === "entreprise" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}><Building2 size={16} /> Entreprise</button>
        </div>

        {form.type === "particulier" ? <div className="mt-4 grid gap-4 sm:grid-cols-[120px_1fr_1fr]">
          <label className="text-sm font-semibold text-slate-700">Civilité<select value={form.civilite} onChange={(event) => field("civilite", event.target.value)} className={inputClass}><option value="M">M.</option><option value="Mme">Mme</option></select></label>
          <label className="text-sm font-semibold text-slate-700">Prénom<input required autoComplete="given-name" value={form.prenom} onChange={(event) => field("prenom", event.target.value)} className={inputClass} /></label>
          <label className="text-sm font-semibold text-slate-700">Nom<input required autoComplete="family-name" value={form.nom} onChange={(event) => field("nom", event.target.value)} className={inputClass} /></label>
        </div> : <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">Raison sociale<input required autoComplete="organization" value={form.raisonSociale} onChange={(event) => field("raisonSociale", event.target.value)} className={inputClass} /></label>
          <label className="text-sm font-semibold text-slate-700">Forme juridique<input value={form.formeJuridique} onChange={(event) => field("formeJuridique", event.target.value)} placeholder="Association, SARL..." className={inputClass} /></label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">SIRET<input required inputMode="numeric" value={form.siret} onChange={(event) => field("siret", event.target.value)} className={inputClass} /></label>
        </div>}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">Email<input required type="email" autoComplete="email" value={form.email} onChange={(event) => field("email", event.target.value)} className={inputClass} /></label>
          <label className="text-sm font-semibold text-slate-700">Téléphone <span className="font-normal text-slate-400">(facultatif)</span><input type="tel" autoComplete="tel" value={form.telephone} onChange={(event) => field("telephone", event.target.value)} className={inputClass} /></label>
        </div>
        <label className="mt-4 block text-sm font-semibold text-slate-700">Adresse<input required autoComplete="street-address" value={form.adresse} onChange={(event) => field("adresse", event.target.value)} className={inputClass} /></label>
        <div className="mt-4 grid gap-4 sm:grid-cols-[140px_1fr_1fr]">
          <label className="text-sm font-semibold text-slate-700">Code postal<input required autoComplete="postal-code" value={form.codePostal} onChange={(event) => field("codePostal", event.target.value)} className={inputClass} /></label>
          <label className="text-sm font-semibold text-slate-700">Ville<input required autoComplete="address-level2" value={form.ville} onChange={(event) => field("ville", event.target.value)} className={inputClass} /></label>
          <label className="text-sm font-semibold text-slate-700">Pays<input required autoComplete="country-name" value={form.pays} onChange={(event) => field("pays", event.target.value)} className={inputClass} /></label>
        </div>

        {data.recuFiscalDisponible ? <p className="mt-5 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800"><FileCheck2 size={17} className="shrink-0" /> Votre reçu fiscal sera généré après confirmation du paiement et envoyé à l’adresse email indiquée.</p> : <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">L’association collecte les informations fiscales, mais l’émission automatique du reçu n’est pas encore activée.</p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={loading || !data.paiementDisponible} className="mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-base font-extrabold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{loading ? <Loader2 size={20} className="animate-spin" /> : <LockKeyhole size={19} />}{frequency === "mensuel" ? `Donner ${amount || "0"} € par mois` : `Donner ${amount || "0"} €`}</button>
        {!data.paiementDisponible && <p className="mt-3 text-center text-xs text-amber-700">Le paiement en ligne n’est pas encore activé par l’association.</p>}
        <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500"><ShieldCheck size={15} /> Paiement sécurisé par Stripe</p>
      </form>
    </div>
  </main>;
}
