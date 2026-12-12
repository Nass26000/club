import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { codeDepuisErreurSupabase } from "@/lib/comptes/erreurs";
import { lireErreurBase } from "@/lib/club/erreurs";
import { lignesEffacement } from "@/lib/joueurs/effacement";
import { messageErreurBase, messageErreurCompte } from "@/lib/messages";

/** D112 : effacer un joueur, valider un club, garder le journal 12 mois, vérifier les e-mails. */

const lire = (chemin: string) => readFileSync(join(process.cwd(), chemin), "utf8");
const M0007 = lire("supabase/migrations/0007_evaluation.sql");
const M0017 = lire("supabase/migrations/0017_espace_supporter.sql");
const M0027 = lire("supabase/migrations/0027_effacement_validation_journal.sql");
const RETOUR = lire("supabase/retours/0027_effacement_validation_journal.sql");

function bloc(sql: string, nom: string): string {
  const debut = sql.indexOf(`create or replace function public.${nom}(`);
  expect(debut, `${nom} absente`).toBeGreaterThanOrEqual(0);
  return sql.slice(debut, sql.indexOf("\n$$;\n", debut) + "\n$$;\n".length);
}

describe("la 0027 et son retour en arrière", () => {
  it("le retour rejoue mot pour mot les deux fonctions d'avant", () => {
    expect(bloc(RETOUR, "proteger_journee_publiee")).toBe(bloc(M0007, "proteger_journee_publiee"));
    expect(bloc(RETOUR, "publier_espace_supporter")).toBe(bloc(M0017, "publier_espace_supporter"));
  });

  it("le gel d'une journée publiée garde tout son corps de la 0007, l'exception en plus", () => {
    const avant = bloc(M0007, "proteger_journee_publiee");
    const apres = bloc(M0027, "proteger_journee_publiee");
    const corps = avant.slice(avant.indexOf("  if tg_table_name = 'tentatives' then"));
    expect(apres.endsWith(corps)).toBe(true);
  });

  it("rien n'est ouvert aux visiteurs, et l'application ne touche pas aux validateurs", () => {
    expect(M0027).not.toMatch(/^grant[^;]*\bto\b[^;]*\b(anon|public)\b/mu);
    expect(M0027).toContain("revoke all on table public.validateurs from public, anon, authenticated;");
    expect(M0027).not.toMatch(/grant[^;]*validateurs/u);
    expect(M0027).not.toMatch(/grant update \([^)]*valide_le/u);
  });

  it("chaque fonction qui écrit retire d'abord les droits de tous", () => {
    const fonctions = [...M0027.matchAll(/create or replace function public\.(\w+)\(/gu)].map((m) => m[1]);
    for (const nom of new Set(fonctions)) {
      expect(M0027, nom).toMatch(new RegExp(`revoke all on function public\\.${nom}\\(`, "u"));
    }
  });
});

describe("la fenêtre d'effacement", () => {
  const rien = { mesures: 0, mesuresPubliees: 0, videos: 0, duels: 0, notes: 0, feuilles: 0, evenements: 0 };

  it("ne liste que ce qui existe, accordé", () => {
    expect(lignesEffacement(rien)).toEqual([]);
    expect(
      lignesEffacement({ ...rien, mesures: 3, mesuresPubliees: 2, videos: 1, notes: 5, feuilles: 1, evenements: 2 })
    ).toEqual([
      "3 mesures d'évaluation (dont 2 publiées)",
      "1 vidéo de mesure",
      "5 notes du staff",
      "1 ligne de feuille de match",
      "2 événements de comportement",
    ]);
    expect(lignesEffacement({ ...rien, mesures: 1 })).toEqual(["1 mesure d'évaluation"]);
  });

  it("un seul chemin efface une fiche dans l'application", () => {
    expect(lire("src/lib/joueurs/depot.ts")).toContain('rpc("effacer_joueur"');
    expect(lire("src/lib/joueurs/actions.ts")).not.toMatch(/export async function supprimer/u);
    expect(lire("src/lib/effectif/depot.ts")).not.toContain(".delete()");
  });
});

describe("les nouveaux messages", () => {
  it("un club pas encore validé, une adresse pas encore confirmée", () => {
    const code = lireErreurBase({ code: "42501", message: "supporter_club_non_valide" });
    expect(code).toBe("SUPPORTER_CLUB_NON_VALIDE");
    expect(messageErreurBase(code)).toContain("validé");
    const compte = codeDepuisErreurSupabase({ code: "email_not_confirmed", message: "Email not confirmed" });
    expect(compte).toBe("EMAIL_NON_CONFIRME");
    expect(messageErreurCompte(compte)).toContain("confirmée");
  });
});
