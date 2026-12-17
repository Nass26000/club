/**
 * La mise en mots de XI Quête (D79) : volumes, séries, blocs. Fonctions pures,
 * qui préparent pour le téléphone une quête déjà écrite (sans le catalogue entier).
 */

import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { exerciceQuete } from "./calculs";
import type { Allegements, BlocDeQuete, LigneQuete, QueteDuJour } from "./generateur";
import { queteDuJour, type EntreeGenerateur } from "./generateur";
import type { UniteQuete, VolumeQuete } from "./types";

const T = textes.quete;

/** L'allure d'un footing : « 6:40 » (minutes:secondes par km). */
export function allureParKm(km: number, minutes: number): string {
  const secondes = Math.round((minutes * 60) / km);
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}`;
}

/** « 22 rép. », « 45 s », « 20 s/côté », « 2 × 6 rép. », « 3 km en 20 min · 6:40/km ». */
export function formaterVolume(volume: VolumeQuete, unite: UniteQuete): string {
  if (typeof volume !== "number" && "km" in volume) {
    const km = formaterNombre(volume.km, Number.isInteger(volume.km) ? 0 : 1);
    return T.kmEn(km, formaterNombre(volume.minutes), allureParKm(volume.km, volume.minutes));
  }
  if (typeof volume !== "number") {
    return `${formaterNombre(volume.series)} ${T.fois} ${formaterNombre(volume.repetitions)} ${T.unitesCourtes.series}`;
  }
  return `${formaterNombre(volume)} ${T.unitesCourtes[unite]}`;
}

/** « 3 séries · 60 s de repos », ou « 1 série ». */
export function formaterSeries(ligne: Pick<LigneQuete, "series" | "reposSec">): string {
  if (ligne.series <= 1) return T.uneSerie;
  const series = `${formaterNombre(ligne.series)} ${T.aSeries}`;
  return ligne.reposSec > 0 ? `${series} · ${formaterNombre(ligne.reposSec)} ${T.reposSecondes}` : series;
}

/** Le titre d'un bloc : Renforcement, Footing, Ballon à la maison (D130). */
export function libelleBloc(bloc: BlocDeQuete["bloc"]): string {
  return T.blocs[bloc];
}

export type LigneAffichee = {
  numero: number;
  nom: string;
  volume: string;
  series: string;
  xp: number;
  /** Un footing (D130) : l'objectif, pour lancer la course au GPS (D131). */
  objectif?: { km: number; minutes: number };
};

export type QueteAffichee = {
  dominante: string;
  semaineAllegee: boolean;
  /** Le palier de reprise est joué (un cran sous le palier acquis). */
  reprise: boolean;
  duree: string;
  blocs: readonly { cle: string; titre: string; lignes: readonly LigneAffichee[] }[];
};

export function afficherQuete(quete: QueteDuJour): QueteAffichee {
  const [min, max] = quete.dureeMin;
  return {
    dominante: T.dominantes[quete.dominante],
    semaineAllegee: quete.semaineAllegee,
    reprise: quete.palierJoue < quete.palierAcquis,
    duree:
      min === max
        ? `${formaterNombre(min)} ${T.dureeMinutes}`
        : `${formaterNombre(min)} ${T.dureeEntre} ${formaterNombre(max)} ${T.dureeMinutes}`,
    blocs: quete.blocs.map((bloc) => ({
      cle: bloc.bloc,
      titre: libelleBloc(bloc.bloc),
      lignes: bloc.lignes.flatMap((ligne) => {
        const exercice = exerciceQuete(ligne.numero);
        if (exercice === undefined) return [];
        return [
          {
            numero: ligne.numero,
            nom: exercice.nom,
            volume: formaterVolume(ligne.volume, exercice.unite),
            series: formaterSeries(ligne),
            xp: exercice.xp,
            ...(typeof ligne.volume === "object" && "km" in ligne.volume
              ? { objectif: { km: ligne.volume.km, minutes: ligne.volume.minutes } }
              : {}),
          },
        ];
      }),
    })),
  };
}

/** Les combinaisons de la checklist : « sommeil, jambes, temps » → clé « 010 ». */
export function cleAllegements(allegements: Allegements): string {
  return [allegements.malDormi, allegements.jambesLourdes, allegements.presse]
    .map((oui) => (oui === true ? "1" : "0"))
    .join("");
}

/**
 * Les huit variantes de la quête du jour selon la checklist : calculées par le
 * serveur, pour que le téléphone n'ait pas à recevoir les 110 fiches.
 */
export function variantesDuJour(entree: EntreeGenerateur): Record<string, QueteAffichee> {
  const variantes: Record<string, QueteAffichee> = {};
  for (const malDormi of [false, true]) {
    for (const jambesLourdes of [false, true]) {
      for (const presse of [false, true]) {
        const allegements = { malDormi, jambesLourdes, presse };
        variantes[cleAllegements(allegements)] = afficherQuete(queteDuJour({ ...entree, allegements }));
      }
    }
  }
  return variantes;
}
