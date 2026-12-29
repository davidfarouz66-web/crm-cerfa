"use client";
import { useEffect, useState } from "react";
type Status = { configured: boolean; connected: boolean; accountId?: string; livemode?: boolean; ready?: boolean; verificationError?: boolean };
export default function StripeConnectPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/stripe/status").then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impossible de vérifier Stripe.");
      setStatus(data);
      const result = new URLSearchParams(window.location.search).get("stripe");
      if (result && result !== "connected") setError(result === "refused" ? "Connexion annulée. Vous pouvez réessayer." : result === "unsupported" ? "Ce compte Stripe ne permet pas la configuration requise. Contactez Trouma Pro." : result === "mode" ? "Le mode test ou réel du compte ne correspond pas à celui de Trouma Pro." : "Connexion non finalisée. Réessayez avec le compte de cette association. Si le problème persiste, contactez Trouma Pro.");
    }).catch(e => setError(e.message));

  }, []);
  async function connect() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/stripe/connect", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Connexion impossible.");
      window.location.assign(data.url);
    } catch (e) { setError(e instanceof Error ? e.message : "Connexion impossible."); setBusy(false); }
  }
  return <div className="space-y-3 rounded-xl border border-brand-100 bg-brand-50 p-4">
    <p className="font-semibold text-sm text-slate-800">Connecter le compte Stripe de votre association</p>
    <p className="text-sm text-slate-600">Autorisez la connexion sur Stripe. Les dons seront encaissés sur votre compte Stripe, sans saisir de clé API ici.</p>
    {status?.accountId && <p className="text-xs text-slate-600">Compte : {status.accountId} · {status.livemode ? "Mode réel" : "Mode test — aucun encaissement réel"}</p>}
    {status?.connected && <p role="status" className="text-sm">{status.verificationError ? "Vérification Stripe temporairement indisponible." : status.ready ? "Compte connecté, prêt à recevoir des dons." : "Compte connecté. Finalisez les informations demandées dans votre tableau de bord Stripe."}</p>}
    {status && !status.configured && <p className="text-sm text-amber-800">La connexion autonome doit encore être activée par Trouma Pro. Contactez votre interlocuteur pour terminer la mise en service.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    <button type="button" onClick={connect} disabled={busy || !status?.configured} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Redirection…" : status?.connected ? "Réautoriser le même compte Stripe" : "Connecter Stripe"}</button>
    {status?.connected && <p className="text-xs text-slate-500">Gérez votre compte et les autorisations depuis <a className="underline" href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">votre tableau de bord Stripe</a>. La révocation bloque les nouveaux paiements du CRM ; les abonnements existants se gèrent dans Stripe.</p>}
  </div>;
}
