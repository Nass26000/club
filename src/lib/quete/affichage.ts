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

/** « 22 rép. », « 45 s », « 20 s/côté », « 2 × 6 rép. ». */
export function formaterVolume(volume: VolumeQuete, unite: UniteQuete): string {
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

/** Le titre d'un bloc : le bloc Force s'appelle « Course » le mardi, « Mobilité » le jeudi. */
export function libelleBloc(bloc: BlocDeQuete["bloc"], dominante: QueteDuJour["dominante"]): string {
  if (bloc === "force" && (dominante === "cardio" || dominante === "repos")) return T.blocCourse;
  if (bloc === "force" && dominante === "mobilite") return T.blocMobilite;
  return T.blocs[bloc];
}

export type LigneAffichee = {
  numero: number;
  nom: string;
  volume: string;
  series: string;
  xp: number;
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
      titre: libelleBloc(bloc.bloc, quete.dominante),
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
 * serveur, pour que le téléphone n'ait pas à recevoir les 100 fiches.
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
