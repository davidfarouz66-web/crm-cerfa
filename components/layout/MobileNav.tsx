"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  FilePlus,
  FileText,
  Menu,
  Clock,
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
import InstallApp from "@/components/InstallApp";
import BrandMark from "@/components/BrandMark";


const navItems = [
  { href: "/dashboard", label: "Accueil", icon: LayoutDashboard },
  { href: "/donateurs", label: "Donateurs", icon: Users },
  { href: "/cerfa/nouveau", label: "Nouveau", icon: FilePlus },
  { href: "/cerfa", label: "CERFA", icon: FileText },
];
const groups = [
  { title: "Mon espace", items: navItems.map(item => item.href === "/cerfa/nouveau" ? { ...item, label: "Nouveau CERFA" } : item) },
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
      { href: "/controle", label: "Relances et alertes", icon: Clock },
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
  const isActive = (href: string) =>
    (matches(href) && !(href === "/cerfa" && matches("/cerfa/nouveau"))) ||
    (href === "/campagnes" && matches("/studio"));
  const inDrawer = !navItems.some(({ href }) => isActive(href));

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
      <header className="border-b border-stone-200 bg-[#faf6f0] pt-[env(safe-area-inset-top)] md:hidden">
        <div className="grid h-14 grid-cols-[1fr_minmax(0,148px)_1fr] items-center px-3">
          <button
            type="button"
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-controls="mobile-menu"
            aria-label="Ouvrir le menu"
            onClick={() => {
              panel.current?.showModal();
              setOpen(true);
            }}
            className={`grid size-11 place-items-center rounded-xl active:bg-brand-100 ${inDrawer ? "bg-brand-100 text-brand-800" : "text-brand-900"}`}
          >
            <Menu size={25} aria-hidden="true" />
          </button>
          <Link className="justify-self-center" href="/dashboard" aria-label="Accueil Trouma Pro">
            <BrandMark width={148} />
          </Link>
          <InstallApp />
        </div>
      </header>
      <dialog
        ref={panel}
        id="mobile-menu"
        aria-label="Menu principal"
        className="mobile-drawer"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="mobile-content">
          <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-100 px-4 py-3 bg-[#faf6f0]">
            <BrandMark width={148} />
            <button
              type="button"
              aria-label="Fermer le menu"
              onClick={close}
              className="ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-700"
            >
              <X size={21} />
            </button>
          </div>
          <nav aria-label="Autres rubriques" className="px-4 pb-3">
            {groups.map((group) => (
              <section key={group.title}>
                <h2 className="mb-1 mt-3 px-3 text-xs font-bold tracking-widest text-slate-500 uppercase">
                  {group.title}
                </h2>
                {group.items.map(({ href, label, icon: Icon }) => {
                  if (href === "/admin" && role !== "superadmin") return null;
                  const active = isActive(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium active:bg-brand-50 ${active ? "bg-brand-50 text-brand-700" : "text-slate-800"}`}
                    >
                      <Icon
                        size={20}
                        className={active ? "text-brand-700" : "text-slate-500"}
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
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center py-3 text-xs font-medium ${active ? "text-brand-600" : "text-slate-500"}`}
            >
              <Icon size={20} className="mb-0.5" />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
