/**
 * L'empreinte du texte de l'accord photo (D84, D123) : ce que le joueur lit
 * avant de cocher la case. La base la garde avec la date de son accord : on
 * sait ainsi quelle version il a acceptée (le texte lui-même est dans git).
 * Elle change toute seule dès que l'un de ces textes change.
 */

import { createHash } from "node:crypto";

import { textes } from "@/textes/fr";

export function empreinteAccordPhoto(): string {
  const A = textes.sante.nutrition.accordPhoto;
  return createHash("sha256").update([A.titre, A.texte, A.envoi, A.preuve, A.case].join("\n"), "utf8").digest("hex");
}
