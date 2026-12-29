"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard } from "lucide-react";

type Status = {
  configured: boolean; connected: boolean; enabled: boolean; live: boolean;
  manual?: boolean; accountId?: string; ready?: boolean; verificationError?: boolean; wrongMode?: boolean;
};

const messages: Record<string, string> = {
  refused: "Connexion annulée. Vous pouvez réessayer.",
  unsupported: "Ce compte Stripe est incompatible. Contactez Trouma Pro.",
  mode: "Le mode test ou réel du compte ne correspond pas à celui de Trouma Pro.",
  different_account: "Choisissez le compte Stripe déjà utilisé par cette association.",
  invalid: "La demande de connexion a expiré. Recommencez depuis cette page.",
};

export default function StripeConnectPanel({ linksPage = false }: { linksPage?: boolean }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/stripe/status", { signal: controller.signal, cache: "no-store" }).then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impossible de vérifier Stripe.");
      setStatus(data);
      const result = new URLSearchParams(window.location.search).get("stripe");
      if (result && result !== "connected") {
        setError(Object.hasOwn(messages, result) ? messages[result] : "Connexion non finalisée. Réessayez avec le compte de cette association.");
      }
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, []);

  async function connect() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/stripe/connect", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Connexion impossible.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connexion impossible.");
      setBusy(false);
    }
  }

  const active = status?.ready && status.enabled;
  const dashboard = <a className="font-semibold underline" href="https://dashboard.stripe.com/" target="_blank" rel="noopener noreferrer">Ouvrir Stripe</a>;
  return <section className="space-y-3 rounded-xl border border-brand-100 bg-brand-50 p-4 text-sm text-brand-950">
    <h2 className="flex items-center gap-2 font-bold">
      {active ? <CheckCircle2 size={19} /> : <CreditCard size={19} />}
      {active ? (status.live ? "Stripe connecté · Paiements activés" : "Stripe connecté · Mode test") : "Paiement par carte avec Stripe"}
    </h2>
    {!status && !error && <p>Vérification de Stripe…</p>}
    {status?.manual && <p>Votre configuration Stripe manuelle est conservée. {status.enabled ? "Les paiements sont activés." : "Les paiements sont désactivés."}</p>}
    {status?.configured && !status.live && <p className="font-semibold text-amber-900">Mode test · Aucun don réel ne sera encaissé via Stripe Connect.</p>}
    {status && !status.configured && !status.manual && <p>La connexion Stripe est en attente d’activation par Trouma Pro.</p>}
    {status?.configured && (status.wrongMode ? <p>Le mode du compte diffère de celui de Trouma Pro. Contactez le support.</p>
      : !status.connected ? <p>Connectez-vous sur Stripe et autorisez Trouma Pro. Les dons arrivent directement sur le compte de votre association.</p>
      : status.verificationError ? <p>Vérification indisponible. Actualisez la page pour réessayer.</p>
      : !status.ready ? <p>Complétez les informations demandées par Stripe puis actualisez cette page. {dashboard}</p>
      : !status.enabled ? <p>Compte connecté. Activez Stripe dans les paramètres de paiement et enregistrez.</p>
      : <p>{linksPage ? "Créez un lien ou partagez un lien existant." : <Link className="font-semibold underline" href="/liens-paiement">Accéder aux liens de paiement</Link>} {dashboard}</p>)}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {status?.configured && (!status.connected || !linksPage) && !status.wrongMode &&
      <button type="button" onClick={connect} disabled={busy}
        className="w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white disabled:opacity-50 sm:w-auto">
        {busy ? "Redirection…" : status.accountId ? "Reconnecter le même compte Stripe" : "Se connecter à Stripe"}
      </button>}
    {linksPage && (status?.manual || status?.connected) && <Link className="block font-semibold underline" href="/parametres?tab=paiements">Gérer les paiements</Link>}
    {!linksPage && status?.accountId && <p className="break-all text-xs">Compte {status.accountId}. Les abonnements existants se gèrent dans Stripe, même après déconnexion.</p>}
  </section>;
}
