"use client";
import { useState } from "react";
import Link from "next/link";
import { formatMontant } from "@/lib/utils";
const plans = [
  {
    name: "Essentiel",
    price: 29,
    description: "1 utilisateur · 2 campagnes",
    features: "Donateurs, reçus et paiements",
  },
  {
    name: "Pro",
    price: 69,
    description: "5 utilisateurs · Campagnes illimitées",
    features: "Galas, rappels et espace donateur",
  },
  {
    name: "Premium",
    price: 149,
    description: "Utilisateurs et campagnes illimités",
    features: "Ambassadeurs, personnalisation et accompagnement",
  },
];
export default function Plans() {
  const [choice, choose] = useState(1),
    [annual, toggle] = useState(false),
    [confirmed, confirm] = useState("");
  const selected = plans[choice];
  return (
    <section className="p-5 md:p-9 space-y-6">
      <Link href="/parametres" className="text-teal-800">
        ← Paramètres
      </Link>
      <h1 className="text-3xl font-semibold">Simuler un abonnement</h1>
      <p className="text-slate-600">
        Tarifs de travail. Cette simulation ne modifie aucun droit et ne
        déclenche aucun prélèvement.
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((p, i) => (
          <button
            key={p.name}
            aria-pressed={i === choice}
            onClick={() => {
              choose(i);
              confirm("");
            }}
            className={
              "rounded-2xl p-6 text-left border-2 space-y-3 " +
              (choice === i
                ? "bg-teal-50 border-teal-700"
                : "border-slate-100 bg-white")
            }
          >
            <b>{p.name}</b>
            <p className="text-3xl font-semibold">
              {p.price} € <small className="text-base">/ mois</small>
            </p>
            <p className="text-sm">{p.description}</p>
            <p className="text-sm text-slate-600">{p.features}</p>
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={annual}
          onChange={(e) => {
            toggle(e.target.checked);
            confirm("");
          }}
        />
        Calculer sur 12 mois
      </label>
      <div className="bg-white rounded-2xl p-6 space-y-4">
        <h2 className="text-xl">
          {selected.name} · {formatMontant(selected.price * (annual ? 12 : 1))}{" "}
          par {annual ? "an" : "mois"}
        </h2>
        <button
          className="bg-teal-800 rounded-xl px-5 py-3 text-white"
          onClick={() =>
            confirm("Simulation validée · aucun abonnement souscrit.")
          }
        >
          Simuler la confirmation
        </button>
        <p role="status">{confirmed}</p>
      </div>
    </section>
  );
}
