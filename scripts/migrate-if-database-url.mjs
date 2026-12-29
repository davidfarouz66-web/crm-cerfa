import { spawnSync } from "node:child_process";

// En prévisualisation, la base peut être partagée avec la production.
if (process.env.VERCEL_ENV === "preview" ||
    [process.env.VERCEL_GIT_COMMIT_REF, process.env.RAILWAY_GIT_BRANCH].includes("trouma-pro-v2-20261224")) {
  console.log("Migration ignorée sur la branche de validation.");
  process.exit(0);
}

const configured = (value) => value && value !== "[SENSITIVE]" ? value : undefined;
const databaseUrl = configured(process.env.DIRECT_URL) || configured(process.env.DATABASE_URL);
if (process.env.VERCEL_ENV === "production") {
  if (process.env.VERCEL_GIT_COMMIT_REF && process.env.VERCEL_GIT_COMMIT_REF !== "main") {
    throw new Error("Seule la branche main peut migrer la production.");
  }
  if (!databaseUrl || !configured(process.env.SUPABASE_URL) || !configured(process.env.SUPABASE_SERVICE_KEY)) {
    throw new Error("Configuration de production incomplète. Vérifier le projet Vercel avant le déploiement.");
  }
}

if (!databaseUrl || databaseUrl === "[SENSITIVE]") {
  console.log("DATABASE_URL/DIRECT_URL absent: Prisma migrate deploy ignoré.");
  process.exit(0);
}

process.env.DATABASE_URL = databaseUrl;

const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  stdio: "inherit",
  env: process.env,
});

process.exit(result.status ?? 1);
