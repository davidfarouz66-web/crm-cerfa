"use client";

import InstallApp from "@/components/InstallApp";
import BrandMark from "@/components/BrandMark";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (res?.ok) {
      router.push("/dashboard");
    } else if (res?.error === "PENDING") {
      setError("Votre compte est en attente de validation par l'administrateur.");
    } else if (res?.error === "SUSPENDED") {
      setError("Votre compte a été suspendu. Contactez l'administrateur.");
    } else {
      setError("Email ou mot de passe incorrect");
    }
  }

  return (
    <div className="min-h-screen bg-[#faf6f0] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-end md:hidden"><InstallApp /></div>
        <div className="text-center mb-8">
          <h1 className="flex justify-center"><BrandMark width={288} /></h1>
          <p className="text-slate-600">Gestion des dons & reçus fiscaux</p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg shadow-stone-900/5 border border-stone-200 p-8">
          <h2 className="text-xl font-semibold text-slate-800 mb-6">Connexion</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@association.fr"
                required
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-700">Mot de passe</label>
                <Link href="/forgot-password" className="text-xs text-[#993817] hover:underline">Mot de passe oublié ?</Link>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500 text-slate-800"
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#ae411c] text-white py-3 rounded-xl font-semibold hover:bg-[#8b3519] transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={18} className="animate-spin" />}
              {loading ? "Connexion..." : "Se connecter"}
            </button>
          </form><Link className="block mt-5 text-center text-[#993817] font-semibold" href="/espace-donateur">Donateur · Retrouver mes CERFA</Link>

          <p className="text-center text-sm text-slate-500 mt-5">
            Pas encore de compte ?{" "}
            <Link href="/register" className="text-[#993817] font-medium hover:underline">Créer un espace</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
