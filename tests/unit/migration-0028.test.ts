import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";
import { join } from "node:path";

/** D119 : des lectures rapides, avec les mêmes droits. */

const lire = (chemin: string) => readFileSync(join(process.cwd(), chemin), "utf8");
const M0010 = lire("supabase/migrations/0010_effectif_refonte.sql");
const M0028 = lire("supabase/migrations/0028_lectures_rapides.sql");
const RETOUR = lire("supabase/retours/0028_lectures_rapides.sql");

/** « nom de la règle, table » et sa condition. */
function regles(sql: string): Map<string, string> {
  return new Map(
    [...sql.matchAll(/^alter policy ("[^"]+"|\w+) on public\.(\w+)\n([\s\S]*?);$/gmu)].map((m) => [
      `${m[1]} / ${m[2]}`,
      m[3] ?? "",
    ])
  );
}
const fonctions = [...M0028.matchAll(/^create or replace function public\.(\w+)\(/gmu)].map((m) => m[1] ?? "");
const vue = (sql: string) => {
  const debut = sql.indexOf("create or replace view public.v_notes_actuelles");
  return sql.slice(debut, sql.indexOf("where rang = 1;", debut));
};

describe("la 0028 et son retour en arrière", () => {
  it("le retour remet exactement les règles changées, et la vue de la 0010", () => {
    expect(regles(M0028).size).toBe(30);
    expect([...regles(RETOUR).keys()].sort()).toEqual([...regles(M0028).keys()].sort());
    expect(vue(RETOUR)).toBe(vue(M0010));
  });

  it("le retour enlève chaque fonction et chaque index ajoutés", () => {
    expect(fonctions).toHaveLength(11);
    for (const nom of fonctions) expect(RETOUR).toContain(`drop function if exists public.${nom}(`);
    for (const [, nom] of M0028.matchAll(/^create index if not exists (\w+)/gmu)) {
      expect(RETOUR).toContain(`drop index if exists public.${nom};`);
    }
  });

  it("aucune des 30 règles changées n'appelle une fonction ligne par ligne", () => {
    for (const [regle, condition] of regles(M0028)) {
      expect(condition, regle).toContain("in (select public.mes_");
      expect(condition, regle).not.toMatch(/public\.(?!mes_|tentatives|compositions)\w+/u);
      // Seules les règles de LECTURE changent.
      expect(condition, regle).not.toContain("with check");
    }
  });

  it("une règle ne dépend pas de la ligne en cours de création (piège de la 0004)", () => {
    const joueurs = regles(M0028).get("joueur_lecture / joueurs") ?? "";
    expect(joueurs).toContain("club_id in (select public.mes_clubs('responsable'))");
    expect(joueurs).not.toMatch(/mes_joueurs_encadres|mes_fiches/u);
    expect(regles(M0028).get("evenement_lecture / evenements")).not.toContain("mes_evenements_encadres");
    expect(regles(M0028).get("atelier_lecture / ateliers")).not.toContain("mes_ateliers");
  });

  it("tout ou rien, sans bloquer l'application plus de 3 secondes", () => {
    for (const sql of [M0028, RETOUR]) {
      expect(sql).toContain("begin;\nset local lock_timeout = '3s';");
      expect(sql.match(/^commit;$/gmu)).toHaveLength(1);
    }
    expect(M0028.lastIndexOf("create index")).toBeLessThan(M0028.indexOf("alter policy club_lecture"));
  });

  it("les fonctions sont fermées aux visiteurs, et la vue suit les droits de qui la lit", () => {
    expect(M0028).not.toMatch(/^grant[^;]*\bto\b[^;]*\b(anon|public)\b/mu);
    for (const nom of fonctions) {
      const debut = M0028.indexOf(`create or replace function public.${nom}(`);
      const tete = M0028.slice(debut, M0028.indexOf("as $$", debut));
      expect(tete, nom).toContain("security definer\nset search_path = ''");
      expect(M0028, nom).toMatch(
        new RegExp(`revoke all on function public\\.${nom}\\([^)]*\\) from public, anon, authenticated;`, "u")
      );
    }
    expect(vue(M0028)).toContain("with (security_invoker = true)");
    expect(vue(M0028)).toContain("partition by n.club_id, n.joueur_id, n.attribut");
  });
});
