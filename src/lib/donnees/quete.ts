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

import { ajouterJours, etatQuete, jourDeSemaine } from "@/lib/quete/calculs";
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
