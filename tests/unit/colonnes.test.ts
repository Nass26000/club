import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Est-ce que les colonnes demandées à Supabase existent vraiment ?
 *
 * Ce test est né de deux vrais défauts, écrits le même jour et invisibles
 * autrement : `profiles.nom_affiche` (la colonne s'appelle `nom`) et
 * `joueurs_equipes.fin` (elle s'appelle `jusqu`). Ni TypeScript ni ESLint ne
 * peuvent les voir — le nom de colonne est une CHAÎNE, et le type de retour est
 * celui qu'on déclare soi-même, donc il mentait sans broncher.
 *
 * À l'exécution, PostgREST aurait répondu « column does not exist », et comme
 * plusieurs de ces lectures ignorent volontairement l'erreur pour ne pas casser
 * un écran, le résultat aurait été une liste vide, un nom manquant, un rang
 * absent : un affichage faux, jamais un plantage. Le genre de défaut qu'on
 * découvre six mois plus tard, sur le terrain.
 */

const RACINE = join(import.meta.dirname, "..", "..");
const DOSSIER_MIGRATIONS = join(RACINE, "supabase", "migrations");

/** Les colonnes de chaque table, lues dans les migrations. */
function colonnesDesTables(): Map<string, Set<string>> {
  const tables = new Map<string, Set<string>>();

  const fichiers = readdirSync(DOSSIER_MIGRATIONS)
    .filter((nom) => nom.endsWith(".sql"))
    .sort();

  for (const fichier of fichiers) {
    const sql = readFileSync(join(DOSSIER_MIGRATIONS, fichier), "utf8");

    // `create table [if not exists] public.X ( ... );`
    const creations = sql.matchAll(
      /create\s+table\s+(?:if\s+not\s+exists\s+)?public\.(\w+)\s*\(([\s\S]*?)\n\);/giu
    );
    for (const creation of creations) {
      const nomTable = creation[1];
      const corps = creation[2];
      if (nomTable === undefined || corps === undefined) continue;

      const colonnes = tables.get(nomTable) ?? new Set<string>();
      for (const ligne of corps.split("\n")) {
        const nette = ligne.trim();
        if (nette.length === 0 || nette.startsWith("--") || nette.startsWith("*")) continue;
        if (/^(constraint|primary|unique|foreign|check|exclude|like)\b/iu.test(nette)) continue;
        const nom = /^(\w+)\s+\S/u.exec(nette);
        if (nom?.[1] !== undefined) colonnes.add(nom[1]);
      }
      tables.set(nomTable, colonnes);
    }

    // `alter table public.X add column [if not exists] Y ...`
    const ajouts = sql.matchAll(
      /alter\s+table\s+(?:if\s+exists\s+)?public\.(\w+)\s+add\s+column\s+(?:if\s+not\s+exists\s+)?(\w+)/giu
    );
    for (const ajout of ajouts) {
      const nomTable = ajout[1];
      const colonne = ajout[2];
      if (nomTable === undefined || colonne === undefined) continue;
      const colonnes = tables.get(nomTable) ?? new Set<string>();
      colonnes.add(colonne);
      tables.set(nomTable, colonnes);
    }
  }

  return tables;
}

/** Les fichiers TypeScript qui parlent à la base. */
function fichiersSource(): string[] {
  const trouves: string[] = [];

  function parcourir(dossier: string): void {
    for (const entree of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, entree.name);
      if (entree.isDirectory()) {
        parcourir(chemin);
      } else if (entree.name.endsWith(".ts") || entree.name.endsWith(".tsx")) {
        trouves.push(chemin);
      }
    }
  }

  parcourir(join(RACINE, "src"));
  return trouves;
}

/** Ce qui ressemble à une clé d'objet sans en être une. */
const MOTS_DE_JAVASCRIPT = new Set(["null", "undefined", "true", "false", "default", "case"]);

type Demande = {
  fichier: string;
  table: string;
  colonne: string;
};

/**
 * Trouve les `.from("table")` suivis d'un `.select("colonnes")`, d'un
 * `.eq("colonne", …)`, d'un `.insert({…})` ou d'un `.update({…})`.
 *
 * On reste volontairement simple : on regarde le texte entre un `.from(` et le
 * `.from(` suivant. C'est suffisant parce que chaque requête est écrite d'un
 * seul tenant dans ce projet, et une analyse plus savante donnerait une
 * confiance qu'elle ne mériterait pas.
 */
function demandes(): Demande[] {
  const trouvees: Demande[] = [];

  for (const fichier of fichiersSource()) {
    const source = readFileSync(fichier, "utf8");
    const morceaux = source.split(/\.from\(\s*"/u);

    for (const morceau of morceaux.slice(1)) {
      const nomTable = /^(\w+)"/u.exec(morceau)?.[1];
      if (nomTable === undefined) continue;
      // Les vues de calcul (`v_…`) ne sont pas des tables : hors de ce test.
      if (nomTable.startsWith("v_")) continue;

      const bloc = morceau.slice(0, 2000);

      for (const select of bloc.matchAll(/\.select\(\s*((?:"[^"]*"\s*\+?\s*)+)\)/gu)) {
        const liste = (select[1] ?? "").replaceAll('"', "").replaceAll("+", "");
        for (const brut of liste.split(",")) {
          const colonne = brut.trim();
          // On ignore les jointures imbriquées et le comptage.
          if (colonne.length === 0 || colonne.includes("(") || colonne === "*") continue;
          trouvees.push({ fichier, table: nomTable, colonne });
        }
      }

      for (const filtre of bloc.matchAll(
        /\.(?:eq|neq|gt|gte|lt|lte|is|in|like|ilike|order)\(\s*"(\w+)"/gu
      )) {
        const colonne = filtre[1];
        if (colonne === undefined) continue;
        trouvees.push({ fichier, table: nomTable, colonne });
      }

      for (const ecriture of bloc.matchAll(/\.(?:insert|update)\(\s*\{([^}]*)\}/gu)) {
        for (const champ of (ecriture[1] ?? "").matchAll(/(?:^|,|\s)(\w+)\s*:/gu)) {
          const colonne = champ[1];
          if (colonne === undefined) continue;
          // Les colonnes de ce projet sont en minuscules avec des tirets bas.
          // Un `valide ? null : motif` ou un objet métier `{ retardMin: … }`
          // dans le même bloc ne sont pas des colonnes : on les écarte, parce
          // qu'un test qui crie à tort finit par ne plus être lu.
          if (!/^[a-z][a-z0-9_]*$/u.test(colonne)) continue;
          if (MOTS_DE_JAVASCRIPT.has(colonne)) continue;
          trouvees.push({ fichier, table: nomTable, colonne });
        }
      }
    }
  }

  return trouvees;
}

describe("les colonnes demandées à Supabase", () => {
  const tables = colonnesDesTables();
  const lues = demandes();

  it("lit bien les migrations", () => {
    expect(tables.size).toBeGreaterThan(5);
    expect(tables.get("joueurs")).toContain("date_naissance");
    expect(tables.get("profiles")).toContain("nom");
    expect(tables.get("joueurs_equipes")).toContain("jusqu");
  });

  it("trouve bien les requêtes du code", () => {
    expect(lues.length).toBeGreaterThan(50);
  });

  it("ne demande aucune colonne qui n'existe pas", () => {
    const inconnues = lues.filter((demande) => {
      const colonnes = tables.get(demande.table);
      // Une table absente des migrations n'est pas l'objet de ce test.
      if (colonnes === undefined) return false;
      return !colonnes.has(demande.colonne);
    });

    expect(
      inconnues.map(
        (demande) =>
          `${demande.table}.${demande.colonne} (${demande.fichier.replace(`${RACINE}/`, "")})`
      )
    ).toEqual([]);
  });

  it("ne parle d'aucune table qui n'existe pas", () => {
    const connues = new Set(tables.keys());
    const inconnues = [...new Set(lues.map((demande) => demande.table))].filter(
      (table) => !connues.has(table)
    );
    expect(inconnues).toEqual([]);
  });
});
