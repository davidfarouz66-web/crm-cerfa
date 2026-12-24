"use client";

import { useEffect, useState } from "react";
import { segments } from "@/lib/segments";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Mail,
  Send,
  Users,
} from "lucide-react";

type History = {
  due: number | null;
  id: string;
  objet: string;
  destinataires: number;
  envoyes: number;
  echecs: number;
  statut: string;
  createdAt: string;
};

export default function CommunicationPage() {
  const router = useRouter();
  const segment = useSearchParams().get("segment") ?? "all";
  const url = "/api/communication?segment=" + encodeURIComponent(segment);
  const [contactable, setContactable] = useState(0);
  const [history, setHistory] = useState<History[]>([]);
  const [due, plan] = useState("");
  const [objet, setObjet] = useState("");
  const [contenu, setContenu] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function load() {
    const r = await fetch(url);
    const d = await r.json();
    if (r.ok) {
      setContactable(d.contactable);
      setHistory(d.history);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        setContactable(d.contactable || 0);
        setHistory(d.history || []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [url]);
  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (
      !confirm(
        `${due ? "Programmer" : "Envoyer"} ce message à ${contactable} donateur(s) ?`,
      )
    )
      return;
    setSending(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch("/api/communication", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          objet,
          contenu,
          segment,
          count: contactable,
          due: due ? new Date(due).toISOString() : null,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Envoi impossible");
      plan("");
      setMessage(
        d.statut === "programmé"
          ? "Envoi programmé."
          : `${d.envoyes} email(s) envoyé(s)${d.echecs ? `, ${d.echecs} échec(s)` : ""}.`,
      );
      setObjet("");
      setContenu("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Envoi impossible");
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
          <Mail size={21} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Communication donateurs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Informez vos donateurs et exportez le fichier CRM.
          </p>
        </div>
      </div>
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <Users className="text-blue-600" size={20} />
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {contactable}
          </p>
          <p className="text-xs text-slate-500">
            adresses joignables, hors oppositions
          </p>
        </div>
        <Link
          href="/api/donateurs/export?format=xlsx"
          prefetch={false}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-emerald-300 hover:bg-emerald-50"
        >
          <FileSpreadsheet className="text-emerald-600" />
          <span>
            <b className="block text-sm text-slate-800">Exporter en Excel</b>
            <span className="text-xs text-slate-500">
              Fichier .xlsx formaté
            </span>
          </span>
          <Download className="ml-auto text-slate-400" size={18} />
        </Link>
        <Link
          href="/api/donateurs/export?format=csv"
          prefetch={false}
          className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-300 hover:bg-blue-50"
        >
          <FileSpreadsheet className="text-blue-600" />
          <span>
            <b className="block text-sm text-slate-800">Exporter en CSV</b>
            <span className="text-xs text-slate-500">
              Compatible Excel et CRM
            </span>
          </span>
          <Download className="ml-auto text-slate-400" size={18} />
        </Link>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        <form
          onSubmit={send}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="font-bold text-slate-900">Nouvel envoi</h2>
          <select
            aria-label="Destinataires"
            disabled={sending}
            className="my-4 w-full rounded-xl border border-slate-200 p-3 text-sm"
            value={segment}
            onChange={(e) => {
              setContactable(0);
              setMessage("");
              setError("");
              router.push("/communication?segment=" + e.target.value);
            }}
          >
            {Object.entries(segments).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">
            Les adresses partagées sont dédoublonnées. Une opposition exclut
            toute l’adresse.
          </p>
          <button
            type="button"
            className="text-teal-800 text-sm font-bold my-3"
            onClick={() => {
              if (!contenu || confirm("Remplacer le brouillon ?")) {
                setObjet("Votre soutien compte pour nous");
                setContenu(
                  "Bonjour {{nom}},\n\nMerci pour votre soutien. Nous serions heureux de vous retrouver pour notre prochaine collecte.\n\nÀ bientôt,\nL’équipe de l’association",
                );
              }
            }}
          >
            Insérer un modèle de relance
          </button>
          <p className="mt-1 text-xs text-slate-500">
            Chaque message est envoyé séparément : les adresses des donateurs
            restent privées.
          </p>
          {error && (
            <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {message && (
            <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
              {message}
            </p>
          )}
          <label className="mt-5 block text-sm font-semibold text-slate-700">
            Objet
            <input
              required
              maxLength={180}
              value={objet}
              onChange={(e) => setObjet(e.target.value)}
              placeholder="Ex. Notre nouvelle campagne solidaire"
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:ring-2 focus:ring-violet-500"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-slate-700">
            Message
            <textarea
              required
              rows={11}
              maxLength={20000}
              value={contenu}
              onChange={(e) => setContenu(e.target.value)}
              placeholder="Rédigez votre message..."
              className="mt-2 w-full resize-y rounded-xl border border-slate-200 px-4 py-3 font-normal leading-relaxed outline-none focus:ring-2 focus:ring-violet-500"
            />
          </label>
          <label className="block my-3 text-sm">
            Programmer pour le{" "}
            <input
              className="field"
              type="datetime-local"
              value={due}
              onChange={(e) => plan(e.target.value)}
            />
          </label>
          <p className="text-xs text-slate-500">
            Vide pour un envoi immédiat. En démo, les messages restent locaux.
            Pour traiter les envois arrivés à échéance, utilisez le lanceur de
            rappels.
          </p>
          <button
            disabled={sending || contactable === 0}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"
          >
            {sending ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Send size={17} />
            )}
            {sending
              ? "Envoi en cours..."
              : `${due ? "Programmer pour" : "Envoyer à"} ${contactable} donateur(s)`}
          </button>
        </form>
        <section>
          <h2 className="mb-3 font-bold text-slate-900">Derniers envois</h2>
          <div className="space-y-3">
            {history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                Aucun envoi pour le moment.
              </div>
            ) : (
              history.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {item.objet}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString("fr-FR")} ·{" "}
                    {item.envoyes}/{item.destinataires} envoyé(s)
                    {item.echecs ? ` · ${item.echecs} échec(s)` : ""}
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${item.statut === "envoye" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}
                  >
                    {item.statut}
                  </span>
                  {item.due && item.statut === "programmé" && (
                    <p className="mt-2 text-sm">
                      {new Date(item.due).toLocaleString("fr-FR")}{" "}
                      <button
                        className="text-red-700"
                        onClick={async () => {
                          if (confirm("Annuler cet envoi ?")) {
                            await fetch("/api/communication?id=" + item.id, {
                              method: "DELETE",
                            });
                            await load();
                          }
                        }}
                      >
                        Annuler
                      </button>
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
