import type { Metadata, Viewport } from "next";
import "./globals.css";
import Providers from "./providers";
import OpenInBrowser from "@/components/OpenInBrowser";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.trouma-pro.fr"),
  title: "Trouma Pro — Gestion des dons",
  description: "CRM de gestion des donateurs et génération de reçus fiscaux CERFA",
  applicationName: "Trouma Pro",
  icons: {
    icon: [
      { url: "/icons/trouma-signature-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/trouma-signature-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/icons/trouma-signature-180.png", sizes: "180x180", type: "image/png" },
  },
  manifest: "/manifest.json",
  openGraph: {
    title: "Trouma Pro — Gestion des dons",
    description: "Gérez vos donateurs et générez vos reçus fiscaux CERFA en quelques clics.",
    url: "https://www.trouma-pro.fr",
    siteName: "Trouma Pro",
    images: [
      {
        url: "/trouma-signature.png",
        width: 2172,
        height: 724,
        alt: "Trouma Pro — Gestion des dons & CERFA",
      },
    ],
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Trouma Pro — Gestion des dons",
    description: "Gérez vos donateurs et générez vos reçus fiscaux CERFA en quelques clics.",
    images: ["/trouma-signature.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#103e43",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="h-full">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Trouma Pro" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      </head>
      <body className="h-full bg-slate-50 antialiased">
        <Providers>{children}</Providers>
        <OpenInBrowser />
      </body>
    </html>
  );
}
