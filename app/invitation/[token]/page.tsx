"use client";
import { use, useEffect, useState } from "react";
type Ticket = {
  name: string;
  status: string;
  arrived: boolean;
  seat: string | null;
  gala: { titre: string; lieu: string; dateEvenement: string };
};
export default function TicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [ticket, setTicket] = useState<Ticket | null>(null),
    [error, setError] = useState("");
  const url = "/api/invitation/" + token;
  useEffect(() => {
    fetch(url)
      .then((r) => r.json())
      .then((t) => (t ? setTicket(t) : setError("Invitation introuvable.")));
  }, [url]);
  async function reply(accept: boolean) {
    const r = await fetch(url, {
      method: "POST",
      body: JSON.stringify({ accept }),
    });
    if (r.ok) location.reload();
    else setError("Impossible de modifier la réponse.");
  }
  return (
    <main className="mx-auto max-w-lg p-5 pt-20">
      {error}
      {ticket && (
        <article className="rounded-3xl bg-white overflow-hidden shadow-lg">
          <header className="bg-[#134c40] text-white p-8">
            <p className="uppercase tracking-widest text-xs mb-5">
              {ticket.status === "confirmé"
                ? "Billet nominatif"
                : "Invitation personnelle"}
            </p>
            <h1 className="font-serif text-4xl">{ticket.gala.titre}</h1>
            <p className="mt-4">
              {new Date(ticket.gala.dateEvenement).toLocaleDateString("fr-FR", {
                dateStyle: "full",
              })}{" "}
              · {ticket.gala.lieu}
            </p>
          </header>
          <section className="p-8 space-y-4">
            <h2 className="font-bold text-2xl">{ticket.name}</h2>
            <p>Statut · {ticket.status}</p>
            {ticket.seat && (
              <p>
                Table {ticket.seat.split("-")[0]} · Place{" "}
                {ticket.seat.split("-")[1]}
              </p>
            )}
            <div className="print:hidden space-y-3">
              {ticket.status === "confirmé" ? (
                <button className="giveAction" onClick={() => print()}>
                  Imprimer mon billet
                </button>
              ) : (
                <button className="giveAction" onClick={() => reply(true)}>
                  Je confirme ma présence
                </button>
              )}
              {!ticket.arrived && ticket.status !== "décliné" && (
                <button onClick={() => reply(false)}>
                  Je ne pourrai pas venir
                </button>
              )}
            </div>
          </section>
        </article>
      )}
    </main>
  );
}
