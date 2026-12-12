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
import { exigerModule, lireAcces } from "@/lib/modules/acces";
import { lireJournee } from "@/lib/evaluation/depot";
import { rapportsDeLaJournee } from "@/lib/evaluation/fiche";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

export const dynamic = "force-dynamic";

/** Un champ CSV : guillemets doublés, point-virgule comme en France. */
function champ(valeur: string): string {
  return `"${valeur.replace(/"/gu, '""')}"`;
}

/**
 * Un texte saisi par quelqu'un. Excel prend pour une FORMULE ce qui commence
 * par `=`, `+`, `-` ou `@` : une apostrophe devant en refait un simple texte.
 * Pas pour les nombres : « -0,12 » doit rester un nombre.
 */
function texteSaisi(valeur: string): string {
  return /^[=+\-@\t\r]/u.test(valeur) ? `'${valeur}` : valeur;
}

export async function GET(
  _requete: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  if ((await lireAcces()) === null) return new Response(null, { status: 401 });
  // Module Évaluations hors de son espace ou fermé : 404 (D104).
  await exigerModule("evaluations");

  const { id } = await params;
  const { clubId } = await lireClubActif();
  if (clubId === null) return new Response(null, { status: 403 });

  const journee = await lireJournee(id, clubId);
  if (journee === null) return new Response(null, { status: 404 });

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

  for (const { atelier, lignes: rapport } of await rapportsDeLaJournee(clubId, journee)) {
    for (const ligne of rapport) {
      lignes.push(
        [
          texteSaisi(journee.libelle),
          journee.date,
          texteSaisi(atelier.protocoleNom),
          String(atelier.protocoleVersion),
          textes.groupes[atelier.groupe],
          texteSaisi(ligne.nom),
          ligne.valeur === null
            ? textes.rapport.nonEvalue
            : formaterNombre(ligne.valeur, atelier.decimales),
          texteSaisi(atelier.unite),
          formaterNombre(atelier.erreurType, atelier.decimales),
          ligne.rang === null ? "" : String(ligne.rang),
          ligne.rang === null ? "" : String(ligne.effectif),
          ligne.exAequo ? textes.rapport.exAequo : "",
          ligne.progression === null ? "" : textes.rapport[ligne.progression],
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
