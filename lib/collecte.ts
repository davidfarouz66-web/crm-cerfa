export type Design = {
  reminders?: boolean;
  cover?: string;
  tone?: string;
  thanks?: string;
  impacts?: string;
  sponsors?: string;
  video?: string;
};
export type Amb = { id: string; name: string; goal: number; total: number };
export function offers(text: string | undefined, defaults: number[]) {
  const rows = new Map<number, string>();
  for (const line of (text || "").split("\n")) {
    const [n, ...words] = line.split("=");
    if (Number.isInteger(+n) && +n > 0 && +n <= 1000000)
      rows.set(+n, words.join("=").trim().slice(0, 70));
  }
  return rows.size
    ? [...rows].slice(0, 8)
    : defaults.map((n) => [n, ""] as [number, string]);
}
export function designFields(input: Design) {
  const clip = (v: unknown, n = 500) =>
    String(v || "")
      .trim()
      .slice(0, n);
  const cover = clip(input.cover, 1024),
    video = clip(input.video, 1024);
  return {
    tone: /^#[0-9a-f]{6}$/i.test(input.tone || "")
      ? String(input.tone)
      : "#116352",
    cover: /^(https:\/\/|\/[^/])/.test(cover) ? cover : "",
    video: video.startsWith("https://") ? video : "",
    thanks: clip(input.thanks),
    impacts: clip(input.impacts, 800),
    sponsors: clip(input.sponsors),
  };
}
