import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * La 0025 recrée des fonctions d'avant « à l'identique, plus un contrôle », et
 * son retour en arrière rejoue les versions d'avant. Ces deux promesses se
 * vérifient sur le texte des fichiers.
 */

const SUPABASE = join(process.cwd(), "supabase");
const lire = (chemin: string) => readFileSync(join(SUPABASE, chemin), "utf8");

const M0011 = lire("migrations/0011_tactiques.sql");
const M0014 = lire("migrations/0014_quete_classement.sql");
const M0018 = lire("migrations/0018_supporter_compte.sql");
const M0025 = lire("migrations/0025_autorisations_modules.sql");
const RETOUR = lire("retours/0025_autorisations_modules.sql");

/** Le bloc `create or replace function public.<nom>(` … `$$;` d'un fichier (unique). */
function bloc(sql: string, nom: string): string {
  const tete = `create or replace function public.${nom}(`;
  const debut = sql.indexOf(tete);
  expect(debut, `${nom} absente`).toBeGreaterThanOrEqual(0);
  expect(sql.indexOf(tete, debut + 1), `${nom} définie deux fois`).toBe(-1);
  const fin = sql.indexOf("\n$$;\n", debut);
  return sql.slice(debut, fin + "\n$$;\n".length);
}

const LECTURES_SUPPORTER = [
  "supporter_club",
  "supporter_matchs",
  "supporter_classements",
  "supporter_joueurs",
  "supporter_buteurs",
  "supporter_actualites",
] as const;

describe("le retour en arrière de la 0025 (SQL exact)", () => {
  it("rejoue mot pour mot les lectures du supporter de la 0018, avec leurs droits", () => {
    for (const nom of LECTURES_SUPPORTER) {
      expect(bloc(RETOUR, nom)).toBe(bloc(M0018, nom));
      expect(RETOUR).toContain(`revoke all on function public.${nom}(uuid) from public, anon;`);
      expect(RETOUR).toContain(`grant execute on function public.${nom}(uuid) to authenticated;`);
    }
    expect(RETOUR).not.toMatch(/grant[^;]*\banon\b/u);
  });

  it("rejoue mot pour mot les tactiques de la 0011 et le classement de la 0014", () => {
    expect(bloc(RETOUR, "enregistrer_tactique")).toBe(bloc(M0011, "enregistrer_tactique"));
    expect(bloc(RETOUR, "supprimer_tactique")).toBe(bloc(M0011, "supprimer_tactique"));
    expect(bloc(RETOUR, "classement_quete")).toBe(bloc(M0014, "classement_quete"));
  });

  it("efface la table et les fonctions de la 0025 APRÈS avoir rejoué ce qui les lit", () => {
    const effacement = RETOUR.indexOf("drop table if exists public.modules_fermes");
    expect(effacement).toBeGreaterThan(0);
    for (const nom of [...LECTURES_SUPPORTER, "enregistrer_tactique", "supprimer_tactique", "classement_quete"]) {
      expect(RETOUR.indexOf(`create or replace function public.${nom}(`)).toBeLessThan(effacement);
    }
    for (const fonction of ["mes_modules_fermes", "module_ouvert", "module_ferme"]) {
      const position = RETOUR.indexOf(`drop function if exists public.${fonction}(`);
      expect(position, fonction).toBeGreaterThan(0);
      expect(position).toBeLessThan(effacement);
    }
  });

  it("retire chaque règle restrictive que la 0025 pose", () => {
    const regles = [...M0025.matchAll(/^create policy "(module : [^"]+)" on (public\.\w+)/gmu)].map(
      (m) => `drop policy if exists "${m[1]}" on ${m[2]};`
    );
    expect(regles.length).toBeGreaterThan(0);
    for (const regle of regles) expect(RETOUR).toContain(regle);
  });
});

describe("la 0025 recrée les fonctions d'avant à l'identique, plus le contrôle", () => {
  /** Retire du texte les lignes du contrôle ajouté (et la déclaration qu'il demande). */
  function sansControle(sql: string): string {
    return sql
      .replace(
        /\n  if not public\.a_role\(v_club, 'responsable'\)\n     and public\.module_ferme\(v_club, 'effectif', 'entraineur'\) then\n    raise exception 'MODULE_FERME' using errcode = '42501';\n  end if;/gu,
        ""
      )
      .replace(
        /\n\n  if not public\.a_role\(p_club, 'responsable'\)\n     and \(public\.module_ferme\(p_club, 'quete', 'joueur'\)\n          or \(public\.a_role\(p_club, 'entraineur'\)\n              and public\.module_ferme\(p_club, 'quete', 'entraineur'\)\)\) then\n    return;\n  end if;/gu,
        ""
      );
  }

  it("enregistrer_tactique : le corps de la 0011 plus MODULE_FERME", () => {
    const nouveau = bloc(M0025, "enregistrer_tactique");
    expect(nouveau).toContain("raise exception 'MODULE_FERME' using errcode = '42501'");
    expect(sansControle(nouveau)).toBe(bloc(M0011, "enregistrer_tactique"));
  });

  it("supprimer_tactique : le corps de la 0011 plus MODULE_FERME", () => {
    const nouveau = bloc(M0025, "supprimer_tactique");
    expect(nouveau).toContain("raise exception 'MODULE_FERME' using errcode = '42501'");
    const ramene = sansControle(nouveau)
      .replace("  v_equipe uuid;\n  v_club   uuid;", "  v_equipe uuid;")
      .replace(
        "select equipe_id, club_id into v_equipe, v_club from public.tactiques",
        "select equipe_id into v_equipe from public.tactiques"
      );
    expect(ramene).toBe(bloc(M0011, "supprimer_tactique"));
  });

  it("classement_quete : le corps de la 0014 plus la fermeture", () => {
    const nouveau = bloc(M0025, "classement_quete");
    expect(nouveau).toContain("public.module_ferme(p_club, 'quete', 'joueur')");
    expect(sansControle(nouveau)).toBe(bloc(M0014, "classement_quete"));
  });

  it("les règles lisent la colonne qui donne le droit, jamais la vue d'ensemble", () => {
    const regles = M0025.slice(M0025.indexOf("-- 4. Les tables propres"));
    expect(regles).not.toContain("module_ouvert(");
    expect(regles).toContain("module_ferme(club_id, 'quete', 'joueur')");
    expect(regles).toContain("module_ferme(club_id, 'entrainement', 'entraineur')");
    expect(regles).toContain("module_ferme(club_id, 'effectif', 'entraineur')");
    expect(regles).toContain("module_ferme(club_id, 'actus', 'entraineur')");
  });
});
