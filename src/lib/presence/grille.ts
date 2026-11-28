/**
 * La grille mensuelle du calendrier (E13), reprise de la mise en page des
 * captures du 27 novembre.
 *
 * Tout ici est pur : des chaînes de dates en entrée, des chaînes en sortie.
 * Aucun `new Date()` sur « maintenant », aucune heure locale dans le calcul —
 * une grille qui changerait de forme selon le fuseau du téléphone serait un
 * piège, et le genre de défaut qu'on ne reproduit jamais chez soi.
 */

/** Les mois, en français, pour l'onglet et le titre. */
const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

/** Lundi d'abord : c'est la semaine française, et celle des captures. */
export const JOURS_COURTS = ["L", "M", "M", "J", "V", "S", "D"] as const;

const FORME_MOIS = /^\d{4}-\d{2}$/u;

/** « 2027-03-03 » → « 2027-03 ». */
export function moisDe(dateIso: string): string {
  return dateIso.slice(0, 7);
}

export function estMois(valeur: unknown): valeur is string {
  return typeof valeur === "string" && FORME_MOIS.test(valeur);
}

/** « 2027-03 » → « mars 2027 ». */
export function libelleMois(mois: string): string {
  const [annee, numero] = mois.split("-");
  if (annee === undefined || numero === undefined) return mois;
  return `${MOIS[Number(numero) - 1] ?? numero} ${annee}`;
}

/** « 2027-03 » → « mars », pour les onglets où la place manque. */
export function libelleMoisCourt(mois: string): string {
  const numero = mois.split("-")[1];
  if (numero === undefined) return mois;
  return MOIS[Number(numero) - 1] ?? mois;
}

function decalerMois(mois: string, pas: number): string {
  const [annee, numero] = mois.split("-").map(Number);
  if (annee === undefined || numero === undefined) return mois;
  const total = annee * 12 + (numero - 1) + pas;
  const anneeCible = Math.floor(total / 12);
  const moisCible = (total % 12) + 1;
  return `${String(anneeCible).padStart(4, "0")}-${String(moisCible).padStart(2, "0")}`;
}

export function moisPrecedent(mois: string): string {
  return decalerMois(mois, -1);
}

export function moisSuivant(mois: string): string {
  return decalerMois(mois, 1);
}

/** Nombre de jours du mois. Février 2028 en a 29, et il faut le savoir. */
export function nombreDeJours(mois: string): number {
  const [annee, numero] = mois.split("-").map(Number);
  if (annee === undefined || numero === undefined) return 0;
  return new Date(Date.UTC(annee, numero, 0)).getUTCDate();
}

/**
 * La grille d'un mois : des semaines de sept cases, lundi en premier.
 *
 * Les cases avant le 1er et après le dernier jour valent `null` — on les laisse
 * vides plutôt que d'y mettre les jours du mois voisin. Sur un téléphone, une
 * case grisée du mois d'à côté se touche par erreur une fois sur trois.
 */
export function grilleDuMois(mois: string): (string | null)[][] {
  const [annee, numero] = mois.split("-").map(Number);
  if (annee === undefined || numero === undefined) return [];

  const premier = new Date(Date.UTC(annee, numero - 1, 1));
  // `getUTCDay()` met dimanche à 0 ; on veut lundi à 0.
  const decalage = (premier.getUTCDay() + 6) % 7;
  const jours = nombreDeJours(mois);

  const cases: (string | null)[] = [
    ...Array.from({ length: decalage }, () => null),
    ...Array.from(
      { length: jours },
      (_, index) => `${mois}-${String(index + 1).padStart(2, "0")}`
    ),
  ];
  while (cases.length % 7 !== 0) cases.push(null);

  const semaines: (string | null)[][] = [];
  for (let debut = 0; debut < cases.length; debut += 7) {
    semaines.push(cases.slice(debut, debut + 7));
  }
  return semaines;
}

/**
 * Les mois à proposer en onglets : ceux qui portent quelque chose, plus celui
 * qu'on regarde et le mois courant — sinon on arrive sur un calendrier vide
 * sans aucun moyen de retrouver les mois qui ont des séances.
 */
export function moisAProposer(
  datesDesEvenements: readonly string[],
  moisAffiche: string,
  moisCourant: string
): string[] {
  const mois = new Set<string>([moisAffiche, moisCourant]);
  for (const date of datesDesEvenements) mois.add(moisDe(date));
  return [...mois].sort();
}

export type Resultat = "victoire" | "nul" | "defaite";

/**
 * Le résultat d'un match, ou `null` quand le score n'est pas saisi.
 *
 * `null` ne veut pas dire 0-0 : il veut dire « pas encore renseigné ». La
 * différence compte — un match sans score affiché comme un nul fausserait le
 * bilan de tout le monde.
 */
export function resultatDuMatch(
  scorePour: number | null,
  scoreContre: number | null
): Resultat | null {
  if (scorePour === null || scoreContre === null) return null;
  if (scorePour > scoreContre) return "victoire";
  if (scorePour === scoreContre) return "nul";
  return "defaite";
}
