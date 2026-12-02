import { execFileSync } from "node:child_process";

import { describe, expect, it } from "vitest";

import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { ajouterJours, resumer } from "@/lib/quete/calculs";
import { totauxDe } from "@/lib/quete/classement";
import type { DefiBonus, JourneeQuete } from "@/lib/quete/types";

/**
 * D80 : la même règle de points est écrite deux fois — `rejouer` (TypeScript)
 * et `quete_totaux` (SQL, migration 0014). Ce test les compare sur 60
 * historiques tirés au hasard (repos, deuxième repos dans la semaine, défis,
 * montées de palier, longues séries).
 *
 * Il lui faut un Postgres où les migrations 0001 → 0014 sont jouées (jamais la
 * base « dev » : il y écrit un club d'essai). Sauté sans la variable :
 *   QUETE_CONCORDANCE_PSQL="/chemin/psql -h 127.0.0.1 -p 54331 -U postgres -d t13"
 */
const PSQL = process.env.QUETE_CONCORDANCE_PSQL;

function suite(graine: number) {
  let x = graine;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

function psql(sql: string): string {
  const [commande = "psql", ...options] = (PSQL ?? "").split(" ").filter((mot) => mot !== "");
  return execFileSync(commande, [...options, "-v", "ON_ERROR_STOP=1", "-Atq"], {
    input: sql,
    encoding: "utf8",
  });
}

describe.skipIf(PSQL === undefined)("XI Quête : les points de la base égalent ceux de l'application", () => {
  it("60 historiques tirés au hasard donnent les mêmes totaux des deux côtés", () => {
    const aujourdhui = aujourdhuiAParis();
    expect(psql("select public.jour_paris();").trim()).toBe(aujourdhui);
    const club = "cccccccc-0000-4000-8000-000000000000";
    const lignes: string[] = [
      `delete from public.clubs where id = '${club}';`,
      `insert into public.clubs (id, nom) values ('${club}', 'Concordance');`,
    ];
    const attendus: string[] = [];
    for (let n = 0; n < 60; n += 1) {
      const hasard = suite(n * 7919 + 13);
      const utilisateur = `dd000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
      const debut = ajouterJours(aujourdhui, -(1 + Math.floor(hasard() * 150)));
      const palierDepart = 1 + Math.floor(hasard() * 10);
      const assiduite = 0.4 + hasard() * 0.6;
      const journees: JourneeQuete[] = [];
      for (let jour = debut; jour <= aujourdhui; jour = ajouterJours(jour, 1)) {
        const tirage = hasard();
        if (tirage < assiduite) {
          const exercices = new Set<number>();
          const combien = 3 + Math.floor(hasard() * 10);
          while (exercices.size < combien) exercices.add(1 + Math.floor(hasard() * 100));
          const defis: DefiBonus[] = hasard() < 0.15 ? ["mur"] : hasard() < 0.1 ? ["centurion", "sans_faille"] : [];
          journees.push({ id: "", jour, statut: "validee", exercices: [...exercices], defis });
        } else if (tirage < assiduite + 0.12) {
          journees.push({ id: "", jour, statut: "repos", exercices: [], defis: [] });
        }
      }
      lignes.push(
        `insert into auth.users (id, email, raw_user_meta_data) values ('${utilisateur}', 'c${n}@essai', '{"nom":"C${n}"}') on conflict do nothing;`,
        `insert into public.profiles (id, nom) values ('${utilisateur}', 'C${n}') on conflict do nothing;`,
        `insert into public.quete_profils (club_id, user_id, palier_depart, commence_le) values ('${club}', '${utilisateur}', ${palierDepart}, '${debut}');`,
        ...journees.map(
          (journee) =>
            `insert into public.quete_journees (id, club_id, user_id, jour, statut, exercices, defis) values (gen_random_uuid(), '${club}', '${utilisateur}', '${journee.jour}', '${journee.statut}', '{${journee.exercices.join(",")}}', '{${journee.defis.join(",")}}');`
        )
      );
      const totaux = totauxDe({ palierDepart, commenceLe: debut }, journees.map(resumer), aujourdhui);
      attendus.push(`${totaux.points}|${totaux.semaine}|${totaux.serie}|${totaux.validees}|${totaux.palier}`);
      lignes.push(
        `select concat_ws('|', points, points_semaine, serie, validees, palier) from public.quete_totaux('${club}', '${utilisateur}');`
      );
    }
    lignes.push(`delete from public.clubs where id = '${club}';`);
    const obtenus = psql(lignes.join("\n")).trim().split("\n");
    expect(obtenus).toEqual(attendus);
  });
});
