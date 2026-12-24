export const CANONICAL_PUBLIC_ORIGIN = process.env.NODE_ENV==="development" && process.env.NEXT_PUBLIC_DEMO==="1" ? "http://localhost:3567" : "https://www.trouma-pro.fr";

export function getPublicBaseUrl() {
  const configured = CANONICAL_PUBLIC_ORIGIN;
  const raw = configured || CANONICAL_PUBLIC_ORIGIN;
  const url = raw.startsWith("http") ? raw : `https://${raw}`;
  const normalized = url.replace(/\/+$/, "");
  if (normalized.includes("localhost") || normalized.includes("127.0.0.1")) {
    return CANONICAL_PUBLIC_ORIGIN;
  }
  return normalized;
}

export function getPublicDonationUrl(galaId: string) {
  return `${getPublicBaseUrl()}/campagnes/${galaId}/don`;
}
