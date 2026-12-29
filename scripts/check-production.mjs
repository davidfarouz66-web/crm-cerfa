import { execFileSync } from "node:child_process";
const origin = "https://www.trouma-pro.fr";
const expected = (process.argv[2] || execFileSync("git", ["ls-remote", "https://github.com/davidfarouz66-web/crm-cerfa.git", "refs/heads/main"], {encoding:"utf8"})).trim().slice(0,12);
if (!/^[0-9a-f]{12}$/.test(expected)) throw new Error("Commit de production inconnu");
for (const path of ["/login", "/espace-donateur","/api/ping"]) {
  const res = await fetch(origin+path, {redirect:"error",cache:"no-store",signal:AbortSignal.timeout(20000)});
  const version = res.headers.get("x-trouma-version");
  console.log(path, res.status, version);
  if (!res.ok || version !== expected) throw new Error("Version attendue sur www.trouma-pro.fr : "+expected);
  if (path === "/api/ping" && (await res.json()).database !== "awake") throw new Error("Base indisponible");
  if (path === "/login" && !(await res.text()).includes("trouma-signature")) throw new Error("Logo manquant");
}
