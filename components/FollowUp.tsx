"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export default function FollowUp({
  id,
  tags,
  date,
}: {
  id: string;
  tags: string[];
  date: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [message, status] = useState("");
  return (
    <form
      className="space-y-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        status("");
        try {
          const res = await fetch("/api/donateurs/" + id + "/suivi", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.fromEntries(new FormData(form))),
          });
          if (!res.ok) throw Error();
          (form.elements.namedItem("body") as HTMLTextAreaElement).value = "";
          status("Suivi enregistré");
          router.refresh();
        } catch {
          status("Enregistrement impossible");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid sm:grid-cols-2 gap-3">
        <label>
          Étiquettes séparées par une virgule
          <input
            className="field"
            name="tags"
            maxLength={300}
            defaultValue={tags.join(", ")}
          />
        </label>
        <label>
          Prochaine relance interne
          <input
            type="date"
            className="field"
            name="date"
            defaultValue={date}
          />
        </label>
      </div>
      <textarea
        className="field"
        maxLength={2000}
        name="body"
        placeholder="Ajouter un échange, un appel ou un rendez-vous…"
      />
      <button
        disabled={busy}
        className="bg-teal-800 text-white px-4 py-2 rounded-xl"
      >
        Enregistrer le suivi
      </button>{" "}
      <span role="status">{message}</span>
    </form>
  );
}
