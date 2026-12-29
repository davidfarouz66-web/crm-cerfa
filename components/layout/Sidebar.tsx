"use client";

import BrandMark from "@/components/BrandMark";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Users, FilePlus, FileText,
  BarChart3, Settings, LogOut, Upload, Shield, Building2, Tv, Link2, Mail,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";

const navItems = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/donateurs", label: "Donateurs", icon: Users },
  { href: "/cerfa/nouveau", label: "Nouveau CERFA", icon: FilePlus },
  { href: "/cerfa", label: "Liste CERFA", icon: FileText },
  { href: "/recapitulatif", label: "Récapitulatif", icon: BarChart3 },
  { href: "/import", label: "Import CSV", icon: Upload },
  { href: "/campagnes", label: "Campagnes", icon: Tv },
  { href: "/liens-paiement", label: "Liens de paiement", icon: Link2 },
  { href: "/communication", label: "Communication", icon: Mail },
  { href: "/parametres", label: "Paramètres", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as { role?: string })?.role;
  const [assocNom, setAssocNom] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/association")
      .then((r) => r.json())
      .then((d) => { if (d?.nom) setAssocNom(d.nom); })
      .catch(() => {});
  }, [pathname]); // recharge quand la page change (utile en mode view-as)

  return (
    <aside className="sidebar fixed left-0 top-0 h-full w-64 bg-brand-900 text-brand-100 flex flex-col z-30">
      <div className="p-5 border-b border-white/15">
        <div className="mb-3 flex justify-center rounded-xl bg-[#faf6f0]">
          <BrandMark width={192} />
        </div>
        {assocNom && (
          <div className="flex items-center gap-2 bg-white/10 rounded-lg px-3 py-2">
            <Building2 size={13} className="text-brand-200 shrink-0" />
            <p className="text-xs text-brand-50 font-medium truncate">{assocNom}</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (pathname.startsWith(item.href + "/") && !(item.href === "/cerfa" && pathname === "/cerfa/nouveau"));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                active
                  ? "bg-brand-100 text-brand-950 shadow-sm"
                  : "text-brand-100 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon size={18} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/15 space-y-1">
        {role === "superadmin" && (
          <Link
            href="/admin"
            className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
              pathname.startsWith("/admin")
                ? "bg-brand-100 text-brand-950 shadow-sm"
                : "text-brand-100 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Shield size={18} />
            Administration
          </Link>
        )}
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-3 px-4 py-3 w-full rounded-lg text-sm text-brand-100 hover:bg-white/10 hover:text-white transition-all"
        >
          <LogOut size={18} />
          Déconnexion
        </button>
      </div>
    </aside>
  );
}
