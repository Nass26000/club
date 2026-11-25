// Hook "Stop" : avant que Claude déclare avoir fini, lance `npm run verify`.
// Si la vérification échoue, Claude est renvoyé au travail avec l'erreur.
// Ne fait rien si le projet n'est pas encore initialisé ou si rien n'a changé.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

let entree = {};
try {
  entree = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {}

// Évite une boucle infinie : si on est déjà relancé par ce hook, on laisse finir.
if (entree.stop_hook_active) process.exit(0);

const racine = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const pkgChemin = join(racine, "package.json");
if (!existsSync(pkgChemin)) process.exit(0);

const pkg = JSON.parse(readFileSync(pkgChemin, "utf8"));
if (!pkg.scripts || !pkg.scripts.verify) process.exit(0);

// Rien de modifié dans le code ? Pas besoin de vérifier.
try {
  const changements = execSync("git status --porcelain -- src supabase tests", {
    cwd: racine,
    encoding: "utf8",
  });
  if (!changements.trim()) process.exit(0);
} catch {
  // Pas de git : on vérifie quand même.
}

try {
  execSync("npm run -s verify", { cwd: racine, stdio: "pipe", encoding: "utf8" });
  process.exit(0);
} catch (e) {
  const sortie = `${e.stdout || ""}\n${e.stderr || ""}`.slice(-4000);
  process.stderr.write(
    "La vérification (npm run verify) échoue. Corrige la cause réelle, sans désactiver " +
      "de test ni de règle, puis relance la vérification.\n\n" +
      sortie
  );
  process.exit(2);
}
