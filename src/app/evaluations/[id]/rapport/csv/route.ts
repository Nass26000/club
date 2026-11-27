/**
 * Export CSV d'une journée d'évaluation (EVAL-F05).
 *
 * Ce que le fichier contient est décidé par la base, pas ici : un joueur qui
 * appellerait cette adresse n'exporterait que ses propres mesures.
 *
 * Le fichier porte la mesure brute, son unité et sa MARGE. Pas de note, pas de
 * score — y compris dans un tableur, où la tentation serait grande d'en faire
 * une moyenne.
 */

import { lireClubActif } from "@/lib/club/session";
import {
  lireJournee,
  listerAteliers,
  listerJoueursDeLAtelier,
  listerMesuresDuProtocole,
  listerTentatives,
} from "@/lib/evaluation/depot";
import { construireRapport, trierRapport } from "@/lib/evaluation/rapport";
import { joueurDansLeGroupe } from "@/lib/evaluation/types";
import { formaterNombre } from "@/lib/metier";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const dynamic = "force-dynamic";

/** Un champ CSV : guillemets doublés, point-virgule comme en France. */
function champ(valeur: string): string {
  return `"${valeur.replace(/"/gu, '""')}"`;
}

export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const personne = await personneConnectee();
  if (personne === null) return new Response(null, { status: 401 });

  const { id } = await params;
  const { clubId } = await lireClubActif();
  if (clubId === null) return new Response(null, { status: 403 });

  const journee = await lireJournee(id, clubId);
  if (journee === null) return new Response(null, { status: 404 });

  const ateliers = await listerAteliers(id);
  const effectif = await listerJoueursDeLAtelier(clubId);

  const lignes: string[] = [
    [
      textes.journees.champLibelle,
      textes.journees.champDate,
      textes.journees.champProtocole,
      textes.protocoles.version,
      textes.journees.champGroupe,
      textes.rapport.colonneJoueur,
      textes.saisie.champValeur,
      textes.protocoles.champUnite,
      textes.protocoles.champErreurType,
      textes.rapport.rang,
      textes.rapport.sur,
      textes.rapport.exAequo,
      // La colonne porte Progrès, Recul, Incertain ou rien : son en-tête ne
      // peut pas s'appeler « Progrès », il annoncerait un seul des quatre.
      textes.rapport.colonneEvolution,
    ]
      .map(champ)
      .join(";"),
  ];

  for (const atelier of ateliers) {
    const tentatives = await listerTentatives(atelier.id);
    const historique = await listerMesuresDuProtocole(atelier.protocoleId);
    const concernes = effectif.filter((joueur) =>
      joueurDansLeGroupe(joueur.postes, atelier.groupe)
    );

    const rapport = trierRapport(
      construireRapport(
        concernes.map((joueur) => ({
          id: joueur.id,
          nom: joueur.nom,
          numero: joueur.numero,
          equipeId: joueur.equipeId,
        })),
        tentatives.map((tentative) => ({
          joueurId: tentative.joueurId,
          valeur: tentative.valeurBrute,
          valide: tentative.valide,
        })),
        historique,
        {
          sens: atelier.sens,
          erreurType: atelier.erreurType,
          journeeId: journee.id,
          dateJournee: journee.date,
          erreurTypeMesuree: atelier.erreurTypeMesuree,
        }
      )
    );

    for (const ligne of rapport) {
      lignes.push(
        [
          journee.libelle,
          journee.date,
          atelier.protocoleNom,
          String(atelier.protocoleVersion),
          textes.groupes[atelier.groupe],
          ligne.nom,
          ligne.valeur === null
            ? textes.rapport.nonEvalue
            : formaterNombre(ligne.valeur, atelier.decimales),
          atelier.unite,
          formaterNombre(atelier.erreurType, atelier.decimales),
          ligne.rang === null ? "" : String(ligne.rang),
          ligne.rang === null ? "" : String(ligne.effectif),
          ligne.exAequo ? textes.rapport.exAequo : "",
          ligne.progression === null
            ? ""
            : ligne.progression === "progres"
              ? textes.rapport.progres
              : ligne.progression === "recul"
                ? textes.rapport.recul
                : textes.rapport.incertain,
        ]
          .map(champ)
          .join(";")
      );
    }
  }

  // BOM : sans lui, Excel lit « Détente » comme « DÃ©tente ».
  const corps = `﻿${lignes.join("\r\n")}\r\n`;

  return new Response(corps, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="evaluation-${journee.date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
