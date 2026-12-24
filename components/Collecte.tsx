"use client";
import { type Language, translate } from "@/lib/languages";
import Link from "next/link";
import { useState } from "react";
import { Heart, Share2, MessageCircle, Check, ArrowRight } from "lucide-react";
import { offers } from "@/lib/collecte";
export function PageHeader({
  name,
  url,
  lang,
  setLang,
}: {
  name: string;
  url: string;
  lang: Language;
  setLang: (l: Language) => void;
}) {
  const t = translate(lang);
  const [copied, setCopied] = useState(false);
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {}
  };
  return (
    <header className="giveHead">
      <strong className="flex items-center gap-2 min-w-0">
        <Heart size={25} fill="currentColor" className="shrink-0" />
        <span className="truncate">{name}</span>
      </strong>
      <div className="flex items-center gap-4 shrink-0 text-sm">
        <select
          className="font-bold text-xs"
          aria-label="Langue"
          value={lang}
          onChange={(e) => setLang(e.target.value as Language)}
        >
          <option value="fr">FR</option>
          <option value="en">EN</option>
          <option value="he">עב</option>
        </select>
        <Link href="/espace-donateur">{t("Mes CERFA")}</Link>
        <a
          className="flex items-center gap-2"
          aria-label="Partager sur WhatsApp"
          target="_blank"
          rel="noreferrer"
          href={"https://wa.me/?text=" + encodeURIComponent(url)}
        >
          <MessageCircle size={19} />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
        <button
          type="button"
          onClick={share}
          className="flex gap-2 items-center"
          aria-label={t("Partager")}
        >
          {copied ? <Check size={18} /> : <Share2 size={18} />}
          <span className="hidden sm:inline">
            {copied ? "Lien copié" : t("Partager")}
          </span>
        </button>
      </div>
    </header>
  );
}
export function Choices({
  impacts,
  defaults,
  amount,
  select,
}: {
  impacts?: string;
  defaults: number[];
  amount: string;
  select: (n: number) => void;
}) {
  const options = offers(impacts, defaults);
  return (
    <div
      className={
        "mt-4 mb-3 grid gap-2 " +
        (options.length % 3 === 0 && !impacts ? "grid-cols-3" : "grid-cols-2")
      }
    >
      {options.map(([value, label]) => (
        <button
          key={value}
          type="button"
          className="giftOption"
          aria-pressed={Number(amount) === value}
          onClick={() => select(value)}
        >
          <b>{value} €</b>
          {label && <span>{label}</span>}
        </button>
      ))}
    </div>
  );
}
export function NextStep({
  value,
  next,
  lang,
}: {
  value: number;
  next: () => void;
  lang: Language;
}) {
  const t = translate(lang);
  return (
    <button
      type="button"
      className="giveAction mt-5"
      disabled={!Number.isInteger(value) || value < 1 || value > 1000000}
      onClick={next}
    >
      {t("Continuer")}
      {value > 0 ? " · " + value + " €" : ""}
      <ArrowRight size={18} />
    </button>
  );
}
export function Extras({
  video,
  sponsors,
  lang,
}: {
  video?: string | null;
  sponsors?: string;
  lang: Language;
}) {
  const t = translate(lang);
  const youtube = video?.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/,
  );
  const vimeo = video?.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  const embed = youtube
    ? "https://www.youtube.com/embed/" + youtube[1]
    : vimeo
      ? "https://player.vimeo.com/video/" + vimeo[1]
      : "";
  return (
    <>
      {embed ? (
        <iframe
          title="Présentation vidéo"
          className="w-full aspect-video rounded-2xl"
          src={embed}
          allowFullScreen
        />
      ) : (
        video?.startsWith("https://") && (
          <video
            controls
            preload="none"
            className="w-full rounded-2xl"
            src={video}
          />
        )
      )}
      {sponsors && (
        <div className="py-4">
          <p className="text-xs uppercase tracking-widest font-bold mb-3">
            {t("Avec le soutien de")}
          </p>
          <div className="flex gap-2 flex-wrap">
            {sponsors.split("\n").map((s, i) => (
              <span
                className="rounded-full bg-white px-4 py-2 border border-black/5 text-sm"
                key={i}
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
