"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FilePlus,
  FileText,
  MoreHorizontal,
  X,
  BarChart3,
  Settings,
  LogOut,
  Shield,
  Tv,
  Link2,
  Mail,
  ChevronRight,
  Upload,
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import BrandMark from "@/components/BrandMark";


const navItems = [
  { href: "/dashboard", label: "Accueil", icon: LayoutDashboard },
  { href: "/donateurs", label: "Donateurs", icon: Users },
  { href: "/cerfa/nouveau", label: "Nouveau", icon: FilePlus },
  { href: "/cerfa", label: "CERFA", icon: FileText },
];
const groups = [
  {
    title: "Collecte",
    items: [
      { href: "/campagnes", label: "Campagnes", icon: Tv },
      { href: "/liens-paiement", label: "Liens de paiement", icon: Link2 },
      { href: "/communication", label: "Communication", icon: Mail },
    ],
  },
  {
    title: "Gestion",
    items: [
      { href: "/recapitulatif", label: "Bilan", icon: BarChart3 },
      { href: "/import", label: "Import CSV", icon: Upload },
      { href: "/parametres", label: "Paramètres", icon: Settings },
      { href: "/admin", label: "Administration", icon: Shield },
    ],
  },
];

export default function MobileNav() {
  const pathname = usePathname();
  const panel = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const { data: session } = useSession();
  const role = (session?.user as { role?: string })?.role;
  const close = () => panel.current?.close();
  const matches = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");
  const isMore =
    groups.some((group) => group.items.some((item) => matches(item.href))) ||
    matches("/studio");

  useEffect(() => {
    const dialog = panel.current;
    const desktop = window.matchMedia("(min-width: 48rem)");
    function dismiss() {
      dialog?.close();
    }
    desktop.addEventListener("change", dismiss);
    window.addEventListener("popstate", dismiss);
    return () => {
      desktop.removeEventListener("change", dismiss);
      window.removeEventListener("popstate", dismiss);
    };
  }, []);

  return (
    <>
      <dialog
        ref={panel}
        id="mobile-plus"
        aria-label="Menu supplémentaire"
        className="mobile-drawer"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="mobile-content">
          <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-5">
            <BrandMark width={186} />
            <button
              type="button"
              aria-label="Fermer le menu"
              onClick={close}
              className="ml-auto grid size-11 place-items-center rounded-full bg-slate-100 text-slate-700"
            >
              <X size={21} />
            </button>
          </div>
          <nav aria-label="Autres rubriques" className="px-4 pb-6">
            {groups.map((group) => (
              <section key={group.title}>
                <h2 className="mb-2 mt-7 px-3 text-xs font-bold tracking-widest text-slate-500 uppercase">
                  {group.title}
                </h2>
                {group.items.map(({ href, label, icon: Icon }) => {
                  if (href === "/admin" && role !== "superadmin") return null;
                  const active = matches(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-14 items-center gap-3 rounded-xl px-3 text-[15px] font-medium active:bg-blue-50 ${active ? "bg-blue-50 text-blue-700" : "text-slate-800"}`}
                    >
                      <Icon
                        size={20}
                        className={active ? "text-blue-700" : "text-slate-500"}
                      />
                      {label}
                      <ChevronRight
                        className="ml-auto text-slate-400"
                        size={16}
                      />
                    </Link>
                  );
                })}
              </section>
            ))}
          </nav>
          <div className="mt-auto border-t border-slate-100 px-4 py-3">
            <button
              type="button"
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-red-600 active:bg-red-50"
              onClick={() => {
                close();
                void signOut({ callbackUrl: "/login" });
              }}
            >
              <LogOut size={20} /> Déconnexion
            </button>
          </div>
        </div>
      </dialog>
      <nav
        aria-label="Navigation principale"
        className="mobile-nav fixed inset-x-0 bottom-0 z-50 flex border-t border-slate-200 bg-white md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {navItems.map(({ href, label, icon: Icon }) => {
          const active =
            matches(href) && !(href === "/cerfa" && matches("/cerfa/nouveau"));
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center py-3 text-xs font-medium ${active ? "text-blue-600" : "text-slate-500"}`}
            >
              <Icon size={20} className="mb-0.5" />
              {label}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-controls="mobile-plus"
          aria-label="Ouvrir le menu Plus"
          onClick={() => {
            panel.current?.showModal();
            setOpen(true);
          }}
          className={`flex flex-1 flex-col items-center py-3 text-xs font-medium ${open || isMore ? "text-blue-600" : "text-slate-500"}`}
        >
          <MoreHorizontal size={20} className="mb-0.5" />
          Plus
        </button>
      </nav>
    </>
  );
}
