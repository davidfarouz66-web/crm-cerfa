"use client";
import BrandMark from "@/components/BrandMark";
import { useEffect, useState } from "react";
import {
  Mail,
  Download,
  LogOut,
  FileText,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
type Receipt = {
  number: string;
  id: string;
  date: string;
  amount: number;
  association: string;
  links: { slug: string; titre: string }[];
};
type Account = { email: string; receipts: Receipt[] };
const year = (r: Receipt) =>
  new Date(r.date).toLocaleString("fr-FR", {
    year: "numeric",
    timeZone: "Europe/Paris",
  });
const money = (n: number) =>
  n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export default function Space() {
  const [account, setAccount] = useState<Account | null>(null),
    [busy, setBusy] = useState(true),
    [email, setEmail] = useState(""),
    [code, setCode] = useState(""),
    [sent, setSent] = useState(false),
    [error, setError] = useState(""),
    [filter, setFilter] = useState("");
  async function refresh() {
    const response = await fetch("/api/espace", { cache: "no-store" });
    if (response.ok) {
      const user: Account = await response.json();
      setAccount(user);
      setFilter((previous) =>
        user.receipts.some((r) => year(r) === previous)
          ? previous
          : user.receipts.length
            ? year(user.receipts[0])
            : "",
      );
    } else setAccount(null);
    setBusy(false);
  }
  useEffect(() => {
    const update = () =>
      refresh().catch(() => {
        setBusy(false);
        setError("Connexion indisponible.");
      });
    update();
    window.addEventListener("pageshow", update);
    const timer = setInterval(update, 60000);
    return () => {
      window.removeEventListener("pageshow", update);
      clearInterval(timer);
    };
  }, []);
  async function act(action: string) {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/espace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email, code }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "Opération impossible");
      setCode("");
      setSent(action === "request");
      if (action === "logout") {
        setAccount(null);
        setEmail("");
      }
      if (action === "verify") await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const [exporting, setExporting] = useState(false);
  async function download(list: Receipt[], bundle = false) {
    setError("");
    setExporting(true);
    try {
      const zip = bundle ? new (await import("jszip")).default() : null;
      const a = document.createElement("a");
      for (const r of list) {
        const res = await fetch("/api/espace?pdf=" + encodeURIComponent(r.id));
        if (res.status === 401) {
          setAccount(null);
          throw Error("Session expirée. Reconnectez-vous.");
        }
        if (!res.ok)
          throw Error("Document indisponible. Contactez l’association.");
        const filename =
          "CERFA-" + r.number.replace(/[^a-zA-Z0-9_-]/g, "-") + ".pdf";
        if (zip) zip.file(filename, await res.arrayBuffer());
        else {
          a.href = URL.createObjectURL(await res.blob());
          a.download = filename;
        }
      }
      if (zip) {
        a.href = URL.createObjectURL(await zip.generateAsync({ type: "blob" }));
        a.download = "CERFA-" + filter + ".zip";
      }
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  }
  const rows = account?.receipts.filter((r) => year(r) === filter) || [];
  return (
    <main className="min-h-screen bg-[#f3f6f3] text-[#173930]">
      <header className="bg-white border-b border-black/5">
        <div className="mx-auto flex max-w-5xl justify-between items-center p-5">
          <Link href="/" className="flex items-center gap-2 font-bold text-xl">
            <BrandMark width={156} />
          </Link>
          {account ? (
            <button
              className="flex gap-2 text-sm"
              onClick={() => act("logout")}
            >
              <LogOut size={18} />
              Déconnexion
            </button>
          ) : (
            <Link href="/login" className="text-sm">
              Accès association
            </Link>
          )}
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-4 py-10 md:py-16">
        {!account ? (
          <form
            className="mx-auto max-w-md rounded-3xl border border-black/5 bg-white p-7 shadow-lg shadow-black/5 md:p-10"
            onSubmit={(e) => {
              e.preventDefault();
              act(sent ? "verify" : "request");
            }}
          >
            <Mail
              className="rounded-2xl bg-teal-50 p-3 text-teal-700"
              size={54}
            />
            <h1 className="mt-6 font-serif text-4xl">
              {sent ? "Consultez vos e-mails" : "Mes reçus fiscaux"}
            </h1>
            <p className="my-5 text-sm text-slate-600 leading-relaxed">
              {sent
                ? "Saisissez le code envoyé à " +
                  email +
                  ". Il est valable 10 minutes."
                : "Retrouvez les CERFA de vos dons, année par année. Utilisez l’adresse indiquée lors de votre don."}
            </p>
            {sent ? (
              <label>
                Code à usage unique
                <input
                  className="field tracking-[.35em] text-xl"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
            ) : (
              <label>
                Adresse e-mail
                <input
                  className="field"
                  placeholder="vous@exemple.fr"
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            <button disabled={busy} className="giveAction mt-5">
              {sent ? "Accéder à mes reçus" : "Recevoir mon code"}
              <ArrowRight size={18} />
            </button>
            {sent && (
              <div className="mt-5 flex justify-between text-sm">
                <button
                  disabled={busy}
                  type="button"
                  onClick={() => act("request")}
                >
                  Renvoyer le code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSent(false);
                    setCode("");
                    setError("");
                  }}
                >
                  Modifier l’adresse
                </button>
              </div>
            )}
            <p className="mt-6 flex items-center gap-2 text-xs text-slate-500">
              <ShieldCheck size={17} />
              Connexion personnelle valable 30 minutes
            </p>
          </form>
        ) : (
          <>
            <div className="flex flex-wrap gap-4 justify-between items-center mb-7">
              <div>
                <p className="text-sm text-teal-800 mb-2">{account.email}</p>
                <h1 className="font-serif text-4xl md:text-5xl">
                  Mes reçus fiscaux
                </h1>
              </div>
              {filter && (
                <select
                  aria-label="Année des dons"
                  className="rounded-xl bg-white px-5 py-3 border border-black/10 font-bold"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {Array.from(new Set(account.receipts.map(year))).map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="rounded-3xl bg-[#114d40] p-7 text-white mb-5">
              <p className="text-emerald-100">
                Dons avec reçu en {filter || "attente"}
              </p>
              <div className="flex items-end justify-between mt-2">
                <strong className="text-4xl">
                  {money(rows.reduce((n, r) => n + r.amount, 0))}
                </strong>
                <span>
                  {rows.length} reçu{rows.length > 1 ? "s" : ""}
                </span>
              </div>
            </div>
            {rows.length > 0 && (
              <button
                className="flex items-center gap-2 font-semibold text-teal-800 mb-5 text-sm"
                disabled={exporting}
                onClick={() => download(rows, true)}
              >
                <Download size={17} />
                {exporting
                  ? "Préparation…"
                  : "Télécharger tous les CERFA " + filter + " (.zip)"}
              </button>
            )}
            <section className="bg-white divide-y divide-slate-100 rounded-3xl">
              {!rows.length && (
                <p className="p-6">
                  Aucun reçu actif disponible pour cette adresse. Vérifiez
                  l’adresse utilisée auprès de votre association.
                </p>
              )}
              {rows.map((r) => (
                <article
                  key={r.id}
                  className="flex items-center gap-3 p-5 flex-wrap"
                >
                  <FileText className="text-teal-700 hidden sm:block" />
                  <div className="flex-1 min-w-36">
                    <b>{r.association}</b>
                    {r.links.map((l) => (
                      <Link
                        className="block text-sm text-teal-800 underline"
                        href={"/don/" + encodeURIComponent(l.slug)}
                        key={l.slug}
                      >
                        Refaire un don · {l.titre}
                      </Link>
                    ))}
                    <p className="text-xs text-slate-500 mt-1">
                      {new Date(r.date).toLocaleDateString("fr-FR", {
                        timeZone: "Europe/Paris",
                      })}{" "}
                      · {r.number}
                    </p>
                  </div>
                  <b>{money(r.amount)}</b>
                  <button
                    disabled={exporting}
                    onClick={() => download([r])}
                    className="flex items-center gap-2 bg-teal-50 text-teal-800 rounded-xl py-3 px-4 text-sm font-bold"
                  >
                    <Download size={16} />
                    PDF
                  </button>
                </article>
              ))}
            </section>
          </>
        )}
        {error && (
          <p role="alert" className="text-center text-red-700 mt-5">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
