"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Download, Share, X } from "lucide-react";

type InstallEvent = Event & {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" } | void>;
};

const InstallContext = createContext<(() => void) | null>(null);

// Keep the browser's one-use prompt across navigation from login to the CRM.
export function InstallProvider({ children }: { children: React.ReactNode }) {
  const prompt = useRef<InstallEvent | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [installed, setInstalled] = useState(false);
  const [apple, setApple] = useState(false);

  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    const onInstalled = () => {
      prompt.current = null;
      dialog.current?.close();
      setInstalled(true);
    };
    const onDisplay = () => {
      if (display.matches || (navigator as Navigator & { standalone?: boolean }).standalone) onInstalled();
    };
    const onPrompt = (event: Event) => {
      if (!window.matchMedia("(max-width: 767px)").matches) return;
      event.preventDefault();
      prompt.current = event as InstallEvent;
    };
    onDisplay();
    display.addEventListener("change", onDisplay);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      display.removeEventListener("change", onDisplay);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    const event = prompt.current;
    if (event) {
      prompt.current = null;
      try {
        const result = await event.prompt();
        if (result?.outcome === "accepted") setInstalled(true);
        return;
      } catch {
        // The browser may have withdrawn its prompt. Show manual steps below.
      }
    }
    setApple(/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    dialog.current?.showModal();
  }

  return (
    <InstallContext.Provider value={installed ? null : install}>
      {children}
      <dialog ref={dialog} aria-labelledby="install-title"
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl bg-[#faf6f0] p-5 text-brand-950 shadow-xl backdrop:bg-black/40">
        <div className="flex items-center justify-between">
          <h2 id="install-title" className="text-lg font-bold">Installer Trouma Pro</h2>
          <button type="button" aria-label="Fermer" onClick={() => dialog.current?.close()} className="grid size-11 place-items-center">
            <X size={20} />
          </button>
        </div>
        <ol className="my-4 list-decimal space-y-3 pl-5 text-sm leading-6 marker:font-bold marker:text-brand-600">
          {apple ? <>
            <li>Dans Safari, touche <Share className="inline" size={17} /> <b>Partager</b>, parfois dans le menu <b>…</b>.</li>
            <li>Choisis <b>Sur l’écran d’accueil</b>.</li>
            <li>Active <b>Ouvrir comme app web</b> si proposé, puis touche <b>Ajouter</b>.</li>
          </> : <>
            <li>Dans Chrome, ouvre le menu <b>⋮</b> en haut à droite.</li>
            <li>Choisis <b>Ajouter à l’écran d’accueil</b> ou <b>Installer l’application</b>.</li>
            <li>Confirme avec <b>Installer</b> ou <b>Ajouter</b>.</li>
          </>}
        </ol>
        <button type="button" onClick={() => dialog.current?.close()} className="w-full rounded-xl bg-brand-600 py-3 font-semibold text-white">J’ai compris</button>
      </dialog>
    </InstallContext.Provider>
  );
}

export default function InstallApp() {
  const install = useContext(InstallContext);
  if (!install) return null;
  return (
    <button type="button" onClick={install}
      className="flex min-h-11 items-center justify-center gap-1 justify-self-end rounded-xl px-2 text-xs font-bold text-brand-700 active:bg-brand-100 md:hidden [@media(display-mode:standalone)]:hidden">
      <Download size={16} aria-hidden="true" /> Installer
    </button>
  );
}
