"use client";
import { use, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { type Design, type Amb } from "@/lib/collecte";
import {
  ArrowUpRight,
  Copy,
  Users,
  Palette,
  Heart,
  CalendarDays,
  Armchair,
} from "lucide-react";
type Guest = {
  id: string;
  name: string;
  email: string;
  status: string;
  seat: string | null;
  token: string;
  arrived: boolean;
};
type Pledge = {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  montant: number;
  honore: boolean;
  rappelEnvoye: boolean;
  dateRappel: string;
};
type Data = {
  titre: string;
  design: Design;
  alias: string;
  slug: string;
  logoUrl: string;
  videoUrl: string;
  couleurPrimaire: string;
  guests: Guest[];
  ambassadors: Amb[];
  promesses: Pledge[];
};
const tabs = [
  "Présentation",
  "Ambassadeurs",
  "Invités",
  "Plan de table",
  "Promesses",
];
const icons = [Palette, Heart, Users, Armchair, CalendarDays];
const fmt = (n: number) => n.toLocaleString("fr-FR") + " €";
export default function Studio({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [data, setData] = useState<Data>(),
    [tab, setTab] = useState(0),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [table, setTable] = useState(1),
    [person, setPerson] = useState("");
  const reload = useCallback(async () => {
    const r = await fetch("/api/studio/" + id + location.search);
    const d = await r.json();
    if (!r.ok || !d) throw Error("Page introuvable");
    setData(d);
  }, [id]);
  useEffect(() => {
    const navigate = () =>
      setTab(
        location.search.includes("link")
          ? 0
          : Math.max(
              0,
              tabs.indexOf(decodeURIComponent(location.hash.slice(1))),
            ),
      );
    void Promise.resolve()
      .then(reload)
      .then(navigate)
      .catch((e) => setNotice(e.message));
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [reload]);
  async function act(action: string, values: object) {
    setBusy(true);
    setNotice("");
    try {
      const r = await fetch("/api/studio/" + id, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...values }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      await reload();
      setNotice(
        action === "invite" || action === "remind"
          ? "Message envoyé."
          : "Enregistré.",
      );
      return true;
    } catch (e) {
      setNotice((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <p className="p-10">{notice || "Chargement…"}</p>;
  const link = !!data.slug;
  const path = link
    ? "/don/" + data.slug
    : data.alias
      ? "/c/" + data.alias
      : "/campagnes/" + id + "/don";
  const origin = location.origin;
  const style = data.design || {};
  const guests = data.guests || [];
  const active = guests.filter((g) => g.status !== "décliné");
  const seated = active.filter((g) => g.seat?.startsWith(table + "-"));
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(origin + url);
      setNotice("Lien copié.");
    } catch {
      setNotice(origin + url);
    }
  };
  return (
    <main className="studio mx-auto max-w-5xl px-4 py-8 md:p-9 text-slate-800">
      <Link
        href={link ? "/liens-paiement" : "/campagnes/" + id}
        className="text-sm text-slate-500"
      >
        ← {link ? "Liens de paiement" : "Paramètres de campagne"}
      </Link>
      <div className="my-6 flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-3xl tracking-tight font-bold">{data.titre}</h1>
        <a
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-bold text-teal-800"
          href={path}
        >
          Voir la page <ArrowUpRight size={17} />
        </a>
      </div>
      {!link && (
        <nav className="flex flex-wrap gap-2 mb-5">
          {tabs.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                className={tab === i ? "" : "secondary"}
                onClick={() => {
                  setTab(i);
                  location.hash = name;
                  setNotice("");
                }}
              >
                <Icon size={15} />
                {name}
              </button>
            );
          })}
        </nav>
      )}
      {notice && (
        <p
          role="status"
          className="my-4 text-sm bg-amber-50 rounded-xl p-3 break-all"
        >
          {notice}
        </p>
      )}
      <fieldset
        disabled={busy}
        className="min-w-0 bg-white rounded-3xl shadow-sm border border-slate-200 p-5 md:p-7 space-y-5"
      >
        {tab === 0 && (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              const values = Object.fromEntries(new FormData(e.currentTarget));
              act(link ? "link" : "design", {
                alias: values.alias,
                design: values,
              });
            }}
          >
            <h2 className="font-bold text-xl">Personnaliser la collecte</h2>
            {!link && (
              <label>
                Adresse courte · {origin}/c/
                <input
                  name="alias"
                  defaultValue={data.alias || ""}
                  placeholder="mon-projet"
                />
              </label>
            )}
            <div className="grid gap-4 sm:grid-cols-[1fr_125px]">
              <label>
                Photo de couverture · URL HTTPS
                <input
                  name="cover"
                  defaultValue={data.logoUrl || style.cover || ""}
                />
              </label>
              <label>
                Couleur
                <input
                  name="tone"
                  type="color"
                  className="h-12"
                  defaultValue={data.couleurPrimaire || style.tone || "#116352"}
                />
              </label>
            </div>
            <label>
              Vidéo · YouTube, Vimeo ou MP4
              <input
                name="video"
                defaultValue={data.videoUrl || style.video || ""}
              />
            </label>
            <label>
              Montants et impact · une ligne par montant
              <textarea
                rows={4}
                name="impacts"
                defaultValue={style.impacts}
                placeholder={"36=Un panier de repas\n72=Deux paniers"}
              />
            </label>
            <label>
              Partenaires et sponsors · un nom par ligne
              <textarea name="sponsors" defaultValue={style.sponsors} />
            </label>
            <label>
              Remerciement après le don
              <textarea name="thanks" defaultValue={style.thanks} />
            </label>
            {!link && (
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  name="reminders"
                  className="!w-5"
                  defaultChecked={style.reminders}
                />
                Rappeler par e-mail les promesses non honorées à la date
                choisie. Le traitement planifié doit être actif sur le serveur.
              </label>
            )}
            <button>Enregistrer la présentation</button>
          </form>
        )}
        {tab === 1 && (
          <>
            <h2 className="text-xl font-bold">
              Ambassadeurs · {data.ambassadors.length}
            </h2>
            <p className="text-sm text-slate-500">
              Partagez chaque lien personnel. Les dons confirmés comptent aussi
              dans le total de la campagne.
            </p>
            <form
              className="flex flex-wrap gap-3 items-end"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (await act("amb", Object.fromEntries(new FormData(f))))
                  f.reset();
              }}
            >
              <label>
                Nom public
                <input required name="name" />
              </label>
              <label>
                Objectif en euros
                <input required type="number" name="goal" min="1" />
              </label>
              <button>Ajouter</button>
            </form>
            {[...data.ambassadors]
              .sort((a, b) => b.total - a.total)
              .map((a, i) => (
                <div
                  key={a.id}
                  className="border-t border-slate-100 pt-4 flex items-center gap-4 flex-wrap"
                >
                  <div className="flex-1 min-w-44">
                    <div className="flex justify-between gap-2 text-sm">
                      <b>
                        {i + 1}. {a.name}
                      </b>
                      <span>
                        {fmt(a.total)} / {fmt(a.goal)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 bg-slate-100 rounded-full">
                      <div
                        style={{
                          width: Math.min(100, (a.total / a.goal) * 100) + "%",
                        }}
                        className="rounded-full bg-teal-600 h-full"
                      />
                    </div>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => copy(path + "?a=" + a.id)}
                  >
                    <Copy size={14} />
                    Copier le lien
                  </button>
                  <a
                    className="text-teal-800 font-semibold text-sm"
                    rel="noreferrer"
                    target="_blank"
                    href={
                      "https://wa.me/?text=" +
                      encodeURIComponent(
                        "Je soutiens " +
                          data.titre +
                          " avec " +
                          a.name +
                          " · " +
                          origin +
                          path +
                          "?a=" +
                          a.id,
                      )
                    }
                  >
                    WhatsApp ↗
                  </a>
                  <a
                    href={path + "?a=" + a.id}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Ouvrir"
                  >
                    <ArrowUpRight size={18} />
                  </a>
                </div>
              ))}
          </>
        )}
        {tab === 2 && (
          <>
            <h2 className="text-xl font-bold">
              {guests.length} invités ·{" "}
              {guests.filter((g) => g.status === "confirmé").length} confirmés ·{" "}
              {guests.filter((g) => g.arrived).length} présents
            </h2>
            <form
              className="flex flex-wrap gap-3 items-end"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (await act("guest", Object.fromEntries(new FormData(f))))
                  f.reset();
              }}
            >
              <label>
                Prénom et nom
                <input required name="name" />
              </label>
              <label>
                E-mail
                <input type="email" required name="email" />
              </label>
              <button>Ajouter un invité</button>
            </form>
            {guests.map((g) => (
              <div
                key={g.id}
                className="flex items-center flex-wrap gap-2 border-t border-slate-100 pt-4 text-sm"
              >
                <div className="flex-1 min-w-44">
                  <b>{g.name}</b> · {g.status} {g.seat && "· " + g.seat}
                  <p className="text-slate-500">{g.email}</p>
                </div>
                <button
                  className="secondary"
                  onClick={() => copy("/invitation/" + g.token)}
                >
                  Copier l’invitation
                </button>
                <button onClick={() => act("invite", { id: g.id })}>
                  Inviter par mail
                </button>
                {g.status === "confirmé" && (
                  <button
                    className="secondary"
                    onClick={() =>
                      act("arrival", { id: g.id, arrived: !g.arrived })
                    }
                  >
                    {g.arrived ? "Annuler l’entrée" : "Pointer"}
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {tab === 3 && (
          <>
            <h2 className="font-bold text-xl">Placement des invités</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <label>
                Table
                <select
                  value={table}
                  onChange={(e) => setTable(+e.target.value)}
                >
                  {Array.from(
                    { length: Math.min(99, Math.max(5, guests.length)) },
                    (_, i) => (
                      <option key={i} value={i + 1}>
                        Table {i + 1}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <label>
                Invité à placer
                <select
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                >
                  <option value="">Choisir un invité</option>
                  {active.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} {g.seat ? "· " + g.seat : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="text-sm text-slate-500">
              Choisissez une place libre pour déplacer l’invité. Cliquez sur un
              nom pour libérer sa place.
            </p>
            <div className="relative mx-auto max-w-lg aspect-square my-5">
              <div className="absolute inset-[24%] rounded-full bg-[#12483e] flex flex-col justify-center items-center text-white shadow-xl">
                <b className="font-serif text-2xl">Table {table}</b>
                <span className="text-emerald-100">{seated.length} / 10</span>
              </div>
              {Array.from({ length: 10 }, (_, i) => {
                const seat = table + "-" + (i + 1);
                const g = seated.find((p) => p.seat === seat);
                const a = (Math.PI * i) / 5;
                return (
                  <button
                    className={
                      "absolute !px-1 !py-2 !text-xs w-[21%] -translate-x-1/2 -translate-y-1/2 " +
                      (g ? "" : "secondary")
                    }
                    title={g?.name}
                    key={seat}
                    style={{
                      left: 50 + 40 * Math.sin(a) + "%",
                      top: 50 - 41 * Math.cos(a) + "%",
                    }}
                    disabled={!g && !person}
                    onClick={async () => {
                      if (
                        await act("seat", {
                          id: g?.id || person,
                          seat: g ? null : seat,
                        })
                      )
                        setPerson("");
                    }}
                  >
                    <span className="truncate">
                      {g?.name || "+ " + (i + 1)}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        {tab === 4 && (
          <>
            <h2 className="font-bold text-xl">Promesses à suivre</h2>
            <p className="text-sm text-slate-500">
              Vérifiez le paiement avant de marquer une promesse honorée. Cette
              action ne crée pas de don.
            </p>
            {!data.promesses.length && <p>Aucune promesse.</p>}
            {data.promesses.map((p) => (
              <div
                key={p.id}
                className="flex gap-3 items-center border-t border-slate-100 pt-4 flex-wrap"
              >
                <div className="flex-1 text-sm">
                  <b>
                    {p.prenom} {p.nom} · {fmt(p.montant)}
                  </b>
                  <p>
                    {p.email} ·{" "}
                    {new Date(p.dateRappel).toLocaleDateString("fr-FR")}
                  </p>
                </div>
                {!p.honore && (
                  <button onClick={() => act("remind", { id: p.id })}>
                    {p.rappelEnvoye
                      ? "Relancer à nouveau"
                      : "Envoyer le rappel"}
                  </button>
                )}
                <button
                  className="secondary"
                  onClick={() => act("paid", { id: p.id, paid: !p.honore })}
                >
                  {p.honore ? "Honorée · annuler" : "Marquer honorée"}
                </button>
              </div>
            ))}
          </>
        )}
      </fieldset>
    </main>
  );
}
