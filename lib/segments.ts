export const segments = {
  all: "Tous les donateurs",
  active: "Avec reçu actif cette année",
  lost: "Avec reçu l’an dernier, aucun cette année",
  dormant: "Dernier reçu il y a plus de six mois",
  company: "Entreprises",
  individual: "Particuliers",
  never: "Sans reçu actif",
};
export type Segment = keyof typeof segments;
export function isSegment(s: unknown): s is Segment {
  return typeof s === "string" && Object.hasOwn(segments, s);
}
