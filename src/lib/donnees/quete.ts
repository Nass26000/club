/**
 * La maquette de XI Quête (D79) : un joueur FICTIF (D19) qui suit le protocole
 * depuis environ deux mois. Fabriquée à partir de la date du jour, pour que la
 * quête affichée soit celle d'aujourd'hui :
 * - départ au palier 2 (test d'entrée), une première série coupée par deux jours
 *   manqués, une série de 21 jours (titres « Constant » et « Discipliné »), un
 *   arrêt de quatre jours, puis la série en cours : 12 jours, jusqu'à hier ;
 * - les dimanches de ces séries sont des repos déclarés ;
 * - chaque journée validée reprend la quête que le générateur proposait ce jour-là.
 * Résultat : rang C, palier 5, une dizaine de quêtes sur 14 dans la barre. Il reste
 * la quête du jour : le visiteur peut la valider (en mémoire, jusqu'au redémarrage).
 */

import { ajouterJours, etatQuete, type JourResume, jourDeSemaine, resumer } from "@/lib/quete/calculs";
import { type LigneBrute, totauxDe } from "@/lib/quete/classement";
import { numerosDeLaQuete, queteDuJour } from "@/lib/quete/generateur";
import type { DonneesQuete, JourneeQuete, TestQuete } from "@/lib/quete/types";

/** Les segments, du plus ancien au plus récent : jours d'activité, puis jours sans rien. */
const SEGMENTS: readonly { actifs: number; trou: number }[] = [
  { actifs: 13, trou: 2 },
  { actifs: 21, trou: 4 },
  { actifs: 12, trou: 0 },
];

export function fabriquerQueteDemo(aujourdhui: string): DonneesQuete {
  const totalJours = SEGMENTS.reduce((somme, segment) => somme + segment.actifs + segment.trou, 0);
  // La série en cours finit hier : aujourd'hui reste à faire.
  const debut = ajouterJours(aujourdhui, -totalJours);
  const tests: TestQuete[] = [
    {
      id: "a0000000-0000-4000-8000-000000000001",
      jour: debut,
      resultats: { pompes: 15, squats: 25, gainage: 40, saut: 160, navette: 9, course: 2000 },
    },
    {
      id: "a0000000-0000-4000-8000-000000000002",
      jour: ajouterJours(aujourdhui, -5),
      resultats: { pompes: 24, squats: 38, gainage: 62, saut: 182, navette: 11, course: 2350 },
    },
  ];
  const donnees: DonneesQuete = { profil: { palierDepart: 2, commenceLe: debut }, journees: [], tests };
  const journees: JourneeQuete[] = [];

  let jour = debut;
  let numero = 0;
  for (const segment of SEGMENTS) {
    for (let index = 0; index < segment.actifs; index += 1) {
      numero += 1;
      const id = `b0000000-0000-4000-8000-${String(numero).padStart(12, "0")}`;
      if (jourDeSemaine(jour) === 7 && index > 0) {
        journees.push({ id, jour, statut: "repos", exercices: [], defis: [] });
      } else {
        const etat = etatQuete({ ...donnees, journees }, jour);
        const quete = queteDuJour({
          jour,
          palier: etat.palier,
          rang: etat.rang,
          serie: etat.serie,
          penalite: etat.penalite,
          axeFaible: etat.axeFaible,
          semaineAllegee: etat.semaineAllegee,
        });
        journees.push({
          id,
          jour,
          statut: "validee",
          exercices: numerosDeLaQuete(quete),
          defis: numero === 20 ? ["mur"] : numero === 41 ? ["centurion"] : [],
        });
      }
      jour = ajouterJours(jour, 1);
    }
    jour = ajouterJours(jour, segment.trou);
  }
  return { ...donnees, journees };
}

// ------------------------------------------------------------------ Classement (D80)

/** Un nombre entre 0 et 1, tiré d'un texte : la maquette est la même à chaque visite. */
function hasard(texte: string): number {
  let valeur = 2166136261;
  for (const caractere of texte) {
    valeur ^= caractere.charCodeAt(0);
    valeur = Math.imul(valeur, 16777619);
  }
  return (valeur >>> 0) / 4294967296;
}

/**
 * Les coéquipiers fictifs du classement : chacun a commencé il y a 20 à 70 jours,
 * à un palier de 1 à 4, et valide entre la moitié et presque tous ses jours.
 * Un sur six a choisi de ne pas apparaître nommé : il garde sa place, anonyme.
 */
export function fabriquerClassementDemo(
  aujourdhui: string,
  joueurs: readonly { id: string; prenom: string; nom: string; equipeId: string }[],
  moi: { donnees: DonneesQuete; visible: boolean; equipeId: string },
  equipe: string | null
): LigneBrute[] {
  const coequipiers = joueurs
    .filter((joueur) => equipe === null || joueur.equipeId === equipe)
    .map((joueur, index): LigneBrute => {
      const anciennete = 20 + Math.floor(hasard(`${joueur.id}-debut`) * 50);
      const debut = ajouterJours(aujourdhui, -anciennete);
      const assiduite = 0.5 + hasard(`${joueur.id}-assiduite`) * 0.47;
      const journees: JourResume[] = [];
      for (let jour = debut; jour < aujourdhui; jour = ajouterJours(jour, 1)) {
        if (jourDeSemaine(jour) === 7) {
          journees.push({ jour, statut: "repos", sommeXp: 0, defis: [] });
        } else if (hasard(`${joueur.id}-${jour}`) < assiduite) {
          const somme = 80 + Math.floor(hasard(`${joueur.id}-${jour}-xp`) * 80);
          journees.push({ jour, statut: "validee", sommeXp: somme, defis: [] });
        }
      }
      const visible = index % 6 !== 2;
      return {
        estMoi: false,
        visible,
        joueurId: visible ? joueur.id : null,
        prenom: visible ? joueur.prenom : null,
        nom: visible ? joueur.nom : null,
        photoLe: null,
        totaux: totauxDe(
          { palierDepart: 1 + Math.floor(hasard(`${joueur.id}-palier`) * 4), commenceLe: debut },
          journees,
          aujourdhui
        ),
      };
    });

  if (equipe !== null && equipe !== moi.equipeId) return coequipiers;
  const profil = moi.donnees.profil;
  if (profil === null) return coequipiers;
  return [
    ...coequipiers,
    {
      estMoi: true,
      visible: moi.visible,
      joueurId: null,
      prenom: "Amine",
      nom: "Kaci",
      photoLe: null,
      totaux: totauxDe(profil, moi.donnees.journees.map(resumer), aujourdhui),
    },
  ];
}
