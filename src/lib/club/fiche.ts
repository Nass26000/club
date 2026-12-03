/**
 * La fiche du club saisie dans Paramètres (D85) : lue et bornée ici, sans base,
 * pour être testable. La base a les mêmes bornes, en dur, et refuserait de toute
 * façon : ce contrôle ne sert qu'à répondre tout de suite, en français.
 */

/** Ce qui part vers les colonnes de `clubs` (migration 0016). `null` = vide. */
export type ValeursFiche = {
  numero_affiliation: string | null;
  ligue: string | null;
  district: string | null;
  siege: string | null;
  couleurs: string | null;
  email_officiel: string | null;
  nombre_equipes: number | null;
};

const CONTROLE = /[\u0000-\u001f\u007f]/u;
const CONTROLE_SAUF_LIGNE = /[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f]/u;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/u;

function brut(donnees: FormData, nom: string): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim() : "";
}

/** Un texte court sur une ligne : vide → `null`, trop long ou avec un caractère de contrôle → refus. */
function ligne(donnees: FormData, nom: string, max: number): string | null | false {
  const valeur = brut(donnees, nom).replace(/\s+/gu, " ");
  if (valeur === "") return null;
  return valeur.length > max || CONTROLE.test(valeur) ? false : valeur;
}

/** La fiche lue du formulaire, ou `null` si une valeur sort des bornes. */
export function lireFiche(donnees: FormData): ValeursFiche | null {
  const affiliation = brut(donnees, "numeroAffiliation").replace(/\s+/gu, "");
  if (affiliation !== "" && !/^[0-9]{1,12}$/u.test(affiliation)) return null;

  // Le siège garde ses retours à la ligne (BP, rue, stade, code postal).
  const siege = brut(donnees, "siege")
    .replace(/\r\n?/gu, "\n")
    .split("\n")
    .map((morceau) => morceau.trim())
    .filter((morceau) => morceau !== "")
    .join("\n");
  if (siege.length > 200 || CONTROLE_SAUF_LIGNE.test(siege)) return null;

  const email = brut(donnees, "emailOfficiel");
  if (email !== "" && (email.length > 120 || !EMAIL.test(email))) return null;

  const nombreBrut = brut(donnees, "nombreEquipes");
  const nombre = nombreBrut === "" ? null : Number(nombreBrut);
  if (nombre !== null && (!Number.isInteger(nombre) || nombre < 0 || nombre > 99)) return null;

  const ligue = ligne(donnees, "ligue", 80);
  const district = ligne(donnees, "district", 80);
  const couleurs = ligne(donnees, "couleurs", 60);
  if (ligue === false || district === false || couleurs === false) return null;

  return {
    numero_affiliation: affiliation === "" ? null : affiliation,
    ligue,
    district,
    siege: siege === "" ? null : siege,
    couleurs,
    email_officiel: email === "" ? null : email,
    nombre_equipes: nombre,
  };
}

/** Un stade ou un dirigeant : deux textes, le premier obligatoire. `null` si refusé. */
export function lireDeuxTextes(
  donnees: FormData,
  premier: { nom: string; max: number },
  second: { nom: string; max: number; obligatoire: boolean }
): [string, string] | null {
  const a = ligne(donnees, premier.nom, premier.max);
  const b = ligne(donnees, second.nom, second.max);
  if (a === false || a === null || b === false) return null;
  if (second.obligatoire && b === null) return null;
  return [a, b ?? ""];
}
