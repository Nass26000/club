/**
 * Le classement (D85) : calculs d'affichage et lecture du formulaire de mise à
 * jour. Pur, sans base ni navigateur, pour être testé. La base a les mêmes
 * contrôles, en dur : ceux-ci ne servent qu'à répondre tout de suite.
 */

import { BORNES_CLASSEMENT, type LigneClassement } from "./types";

/** Le différentiel de buts : jamais stocké, calculé à l'affichage. */
export function difference(ligne: Pick<LigneClassement, "butsPour" | "butsContre">): number {
  return ligne.butsPour - ligne.butsContre;
}

/** « +15 », « 0 », « −5 » : le signe se lit. */
export function formaterDifference(valeur: number): string {
  if (valeur > 0) return `+${valeur}`;
  if (valeur < 0) return `−${Math.abs(valeur)}`;
  return "0";
}

/** La ligne du club dans le classement, s'il y en a une. */
export function ligneDuClub(lignes: readonly LigneClassement[]): LigneClassement | null {
  return lignes.find((ligne) => ligne.estNous) ?? null;
}

/** Ce que le formulaire envoie, lu et contrôlé. */
export type SaisieClassement = {
  competition: string;
  journee: number;
  arreteLe: string;
  /** Rangées par place, sans trou ni doublon de place. */
  lignes: LigneClassement[];
};

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;
const CONTROLE = /[\u0000-\u001f\u007f]/u;

function texte(donnees: FormData, nom: string): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().replace(/\s+/gu, " ") : "";
}

/** Un entier dans ses bornes, ou `null`. Un champ vide vaut 0 (une équipe sans match). */
function entier(donnees: FormData, nom: string, [min, max]: readonly [number, number]): number | null {
  const brut = texte(donnees, nom);
  const valeur = brut === "" ? 0 : Number(brut);
  return Number.isInteger(valeur) && valeur >= min && valeur <= max ? valeur : null;
}


/** Une date AAAA-MM-JJ qui existe au calendrier (refuse le 31 février). */
function dateReelle(valeur: string): boolean {
  if (!FORME_DATE.test(valeur)) return false;
  const date = new Date(`${valeur}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === valeur;
}

/**
 * Lit le formulaire « Mettre à jour le classement ». Une rangée dont le nom
 * d'équipe est vide est ignorée : c'est ainsi qu'on retire une équipe. Rend
 * `null` au moindre défaut, sans deviner.
 */
export function lireSaisieClassement(donnees: FormData, nombreDeRangees: number): SaisieClassement | null {
  const competition = texte(donnees, "competition");
  if (competition === "" || competition.length > BORNES_CLASSEMENT.texte || CONTROLE.test(competition)) {
    return null;
  }
  const journee = entier(donnees, "journee", BORNES_CLASSEMENT.journee);
  const arreteLe = texte(donnees, "arreteLe");
  if (journee === null || !dateReelle(arreteLe)) return null;

  const nous = texte(donnees, "nous");
  const lignes: LigneClassement[] = [];
  const rangees = Math.min(Math.max(0, Math.trunc(nombreDeRangees)), 40);

  for (let i = 0; i < rangees; i++) {
    const equipe = texte(donnees, `equipe-${i}`);
    if (equipe === "") continue;
    if (equipe.length > BORNES_CLASSEMENT.texte || CONTROLE.test(equipe)) return null;

    const place = entier(donnees, `place-${i}`, [1, BORNES_CLASSEMENT.lignes[1]]);
    const points = entier(donnees, `points-${i}`, BORNES_CLASSEMENT.points);
    const joues = entier(donnees, `joues-${i}`, BORNES_CLASSEMENT.matchs);
    const gagnes = entier(donnees, `gagnes-${i}`, BORNES_CLASSEMENT.matchs);
    const nuls = entier(donnees, `nuls-${i}`, BORNES_CLASSEMENT.matchs);
    const perdus = entier(donnees, `perdus-${i}`, BORNES_CLASSEMENT.matchs);
    const butsPour = entier(donnees, `butsPour-${i}`, BORNES_CLASSEMENT.buts);
    const butsContre = entier(donnees, `butsContre-${i}`, BORNES_CLASSEMENT.buts);
    if (
      place === null || place === 0 ||
      points === null || joues === null || gagnes === null || nuls === null ||
      perdus === null || butsPour === null || butsContre === null
    ) {
      return null;
    }
    if (gagnes + nuls + perdus > joues) return null;

    lignes.push({
      place,
      equipe,
      estNous: nous === String(i),
      points,
      joues,
      gagnes,
      nuls,
      perdus,
      butsPour,
      butsContre,
    });
  }

  const [min, max] = BORNES_CLASSEMENT.lignes;
  if (lignes.length < min || lignes.length > max) return null;

  // Les places : chacune une fois. Elles décident de l'ordre, comme sur le site de la FFF.
  const places = new Set(lignes.map((ligne) => ligne.place));
  if (places.size !== lignes.length) return null;
  if (lignes.filter((ligne) => ligne.estNous).length > 1) return null;

  lignes.sort((a, b) => a.place - b.place);
  return {
    competition,
    journee,
    arreteLe,
    lignes: lignes.map((ligne, index) => ({ ...ligne, place: index + 1 })),
  };
}
