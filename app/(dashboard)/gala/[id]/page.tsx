"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { Loader2, Save, ArrowLeft, Monitor, Smartphone, QrCode, Link2, FileDown, ImageIcon, Upload, X } from "lucide-react";
import { CANONICAL_PUBLIC_ORIGIN } from "@/lib/public-url";

interface Gala {
  alias?:string; id: string; titre: string; description: string | null; logoUrl: string | null; videoUrl: string | null;
  objectif: number; dateEvenement: string; lieu: string | null; typeProjet: string;
  couleurPrimaire: string; couleurSecondaire: string;
  promesseEnabled: boolean; mensualiteEnabled: boolean;
  mensualiteOptions: string; mensualiteDebutMode: string;
  mensualiteDebutDate: string | null; actif: boolean; totalCollecte: number;
}

const PROJECT_TYPES = [
  { value: "general", label: "Général" },
  { value: "mariage", label: "Mariages" },
  { value: "orphelin", label: "Orphelins" },
  { value: "panier_repas", label: "Paniers repas" },
  { value: "fetes", label: "Fêtes" },
  { value: "urgence", label: "Urgences" },
];

async function readJsonResponse(res: Response) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Réponse serveur invalide. Rechargez la page ou reconnectez-vous.");
  }
}

export default function GalaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [gala, setGala] = useState<Gala | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState("");

  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [campaignImageUrl, setCampaignImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [objectif, setObjectif] = useState("");
  const [dateEvenement, setDateEvenement] = useState("");
  const [lieu, setLieu] = useState("");
  const [typeProjet, setTypeProjet] = useState("general");
  const [couleurPrimaire, setCouleurPrimaire] = useState("#103e43");
  const [couleurSecondaire, setCouleurSecondaire] = useState("#ffffff");
  const [actif, setActif] = useState(false);
  const [promesseEnabled, setPromesseEnabled] = useState(false);
  useEffect(() => {
    fetch(`/api/gala/${id}`)
      .then(async r => {
        if (r.status === 401 || r.redirected) {
          router.push(`/login?callbackUrl=${encodeURIComponent(`/campagnes/${id}`)}`);
          return null;
        }
        const g = await readJsonResponse(r);
        if (!r.ok || g?.error) throw new Error(g?.error || "Campagne introuvable");
        return g as Gala;
      })
      .then((g) => {
        if (!g) return;
        setGala(g);
        setTitre(g.titre);
        setDescription(g.description || "");
        setCampaignImageUrl(g.logoUrl || "");
        setVideoUrl(g.videoUrl || "");
        setObjectif(String(g.objectif));
        setDateEvenement(g.dateEvenement ? g.dateEvenement.slice(0, 16) : "");
        setLieu(g.lieu || "");
        setTypeProjet(g.typeProjet || "general");
        setCouleurPrimaire(g.couleurPrimaire);
        setCouleurSecondaire(g.couleurSecondaire);
        setActif(g.actif);
        setPromesseEnabled(g.promesseEnabled);
        setError("");
      })
      .catch(e => setError(e instanceof Error ? e.message : "Chargement de la campagne impossible"));
  }, [id, router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const response=await fetch(`/api/gala/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre, description, logoUrl: campaignImageUrl, videoUrl, objectif, dateEvenement, lieu, typeProjet,
        couleurPrimaire, couleurSecondaire, actif,
        promesseEnabled,
      }),
    }).catch(()=>null);
    setSaving(false);
    if(!response?.ok){setError("Enregistrement impossible.");return;}
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  async function handleCoverUpload(file: File) {
    setUploadingCover(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", "campaign");
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json();
    setUploadingCover(false);
    if (data.url) setCampaignImageUrl(data.url);
  }

  function copyLink() {
    navigator.clipboard.writeText(donUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  if (!gala) return error ? (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
        {error}
      </div>
    </div>
  ) : <div className="flex justify-center py-24"><div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" /></div>;

  const publicOrigin = CANONICAL_PUBLIC_ORIGIN;
  const donUrl = gala.alias ? publicOrigin+"/c/"+gala.alias : `${publicOrigin}/campagnes/${id}/don`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(donUrl)}`;
  const fmt = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const pct = Math.min(100, Math.round((gala.totalCollecte / gala.objectif) * 100));

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <button onClick={() => router.push("/campagnes")} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 text-sm mb-6">
        <ArrowLeft size={16} /> Retour aux campagnes
      </button>

      {/* Stats rapides */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <h1 className="font-bold text-slate-800 text-lg">{gala.titre}</h1>
          <span className={`w-fit text-xs px-3 py-1 rounded-full font-medium ${actif ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
            {actif ? "En cours" : "Inactif"}
          </span>
        </div>
        <div className="flex justify-between text-sm mb-2">
          <span className="font-bold text-slate-800">{fmt(gala.totalCollecte)}</span>
          <span className="text-slate-400">{pct}% de {fmt(gala.objectif)}</span>
        </div>
        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(pct, 1)}%`, backgroundColor: couleurPrimaire }} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4">
          <a href={`/campagnes/${id}/ecran`} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-1.5 bg-slate-800 text-white py-2 rounded-xl text-xs font-semibold hover:bg-slate-700">
            <Monitor size={13} /> Projecteur
          </a>
          <a href={`/campagnes/${id}/saisie`} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-1.5 bg-brand-600 text-white py-2 rounded-xl text-xs font-semibold hover:bg-brand-700">
            <Smartphone size={13} /> Saisie staff
          </a>
          <a href={`/campagnes/${id}/don`} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-1.5 bg-brand-600 text-white py-2 rounded-xl text-xs font-semibold hover:bg-brand-700">
            Page don
          </a>
        </div>
      </div>

      <div className="mb-6 rounded-2xl bg-teal-950 text-white p-5"><h2 className="text-xl font-bold mb-3">Collecte et gala</h2><div className="flex flex-wrap gap-2">{["Présentation","Ambassadeurs","Invités","Plan de table","Promesses"].map(name=><Link className="bg-white/10 hover:bg-white/20 px-3 py-2 rounded-lg text-sm" key={name} href={"/studio/"+id+"#"+name}>{name}</Link>)}</div></div>
      {/* QR code + lien */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-6">
        <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2"><QrCode size={16} /> Lien & QR code de don</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <Image unoptimized src={qrUrl} alt="QR code" width={128} height={128} className="w-32 h-32 sm:w-28 sm:h-28 rounded-xl mx-auto sm:mx-0" />
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <p className="text-xs text-slate-400 mb-1">Lien de don à partager :</p>
            <p className="text-xs font-mono text-slate-600 break-all mb-3">{donUrl}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button onClick={copyLink}
                className="flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 px-3 py-2 rounded-lg">
                <Link2 size={12} /> {copiedLink ? "Copié !" : "Copier"}
              </button>
              <a href={`/api/gala/${id}/pdf/affiche`} target="_blank"
                className="flex items-center justify-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700 bg-brand-50 px-3 py-2 rounded-lg">
                <FileDown size={12} /> Affiche PDF
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Formulaire paramètres */}
      <form onSubmit={handleSave} className="space-y-4">

        {/* Infos générales */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Informations générales</h2>
          <input value={titre} onChange={e => setTitre(e.target.value)} placeholder="Titre *" required
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
          <div>
            <label className="text-xs text-slate-500 mb-2 flex items-center gap-1.5">
              <ImageIcon size={13} /> Image principale de la campagne
            </label>
            <label className="relative block border-2 border-dashed border-slate-200 rounded-xl overflow-hidden cursor-pointer hover:border-brand-400 hover:bg-brand-50 transition-all">
              {campaignImageUrl ? (
                <>
                  <Image unoptimized src={campaignImageUrl} alt="Image de campagne" width={1200} height={675} className="w-full aspect-video object-cover" />
                  <button type="button" onClick={(e) => { e.preventDefault(); setCampaignImageUrl(""); }}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 text-slate-600 flex items-center justify-center shadow-sm hover:bg-white">
                    <X size={16} />
                  </button>
                </>
              ) : (
                <div className="aspect-video flex flex-col items-center justify-center text-slate-400">
                  {uploadingCover ? <Loader2 size={24} className="animate-spin text-brand-500" /> : <Upload size={24} />}
                  <p className="text-xs mt-2">Ajouter une image</p>
                </div>
              )}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                onChange={e => e.target.files?.[0] && handleCoverUpload(e.target.files[0])} />
            </label>
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Message de cause affiché sur la page de don</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)}
            placeholder="Expliquez la cause, pourquoi cette collecte existe, à quoi l'argent va servir, et pourquoi il faut participer maintenant."
            rows={4} className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none" />
          </div>
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Vidéo de présentation (lien YouTube ou Vimeo)</label>
            <input value={videoUrl} onChange={e => setVideoUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Objectif (€)</label>
              <input type="number" value={objectif} onChange={e => setObjectif(e.target.value)} min="1" required
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Date de l&apos;événement</label>
              <input type="datetime-local" value={dateEvenement} onChange={e => setDateEvenement(e.target.value)}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
          </div>
          <input value={lieu} onChange={e => setLieu(e.target.value)} placeholder="Lieu"
            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
          <div>
            <label className="text-xs text-slate-500 mb-1 block">Type de projet</label>
            <select value={typeProjet} onChange={e => setTypeProjet(e.target.value)}
              className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white">
              {PROJECT_TYPES.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Couleur principale</label>
              <div className="flex items-center gap-2">
                <input type="color" value={couleurPrimaire} onChange={e => setCouleurPrimaire(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer" />
                <span className="text-sm text-slate-600">{couleurPrimaire}</span>
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Couleur secondaire</label>
              <div className="flex items-center gap-2">
                <input type="color" value={couleurSecondaire} onChange={e => setCouleurSecondaire(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer" />
                <span className="text-sm text-slate-600">{couleurSecondaire}</span>
              </div>
            </div>
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={actif} onChange={e => setActif(e.target.checked)} className="w-4 h-4" />
            <span className="text-sm font-medium text-slate-700">Campagne active (visible en direct)</span>
          </label>
        </div>

        {/* Promesses de don */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" checked={promesseEnabled} onChange={e => setPromesseEnabled(e.target.checked)} className="w-4 h-4 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-700">Activer les promesses de don</p>
              <p className="text-xs text-slate-400 mt-0.5">Permet aux donateurs de s&apos;engager à faire un don sans payer immédiatement. L&apos;association les recontacte à la date choisie pour finaliser le paiement.</p>
            </div>
          </label>
        </div>

        {error&&<p role="alert">{error}</p>}
        <button type="submit" disabled={saving}
          className="w-full py-4 rounded-2xl font-bold text-white flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          style={{ backgroundColor: couleurPrimaire }}>
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {saved ? "Enregistré !" : "Enregistrer les paramètres"}
        </button>
      </form>
    </div>
  );
}
