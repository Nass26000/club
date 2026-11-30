import { createFile, MP4BoxBuffer, type Movie, type Track } from "mp4box";

import { cadencesDepuisPiste, ErreurMesure, type Cadences } from "@/lib/metier";

/**
 * Lit la cadence d'une vidéo DANS le fichier, avec mp4box.js : échelle de temps
 * et nombre d'images de la piste vidéo (TRD §6). La cadence n'est jamais devinée.
 *
 * Deux valeurs sont rendues :
 *  - `cadenceEnregistrement` : la vitesse à laquelle la scène a été filmée ;
 *    c'est la seule qui sert au calcul.
 *  - `cadenceLecture` : la vitesse à laquelle le fichier se lit. Certains
 *    téléphones exportent un ralenti à 30 images/s de lecture : les deux
 *    valeurs diffèrent alors, et l'écran les montre toutes les deux.
 */
export async function lireCadence(fichier: Blob): Promise<Cadences> {
  const info = await lireMetadonnees(fichier);
  const piste = choisirPisteVideo(info);

  return cadencesDepuisPiste({
    nombreImages: piste.nb_samples,
    dureePiste: piste.duration,
    echellePiste: piste.timescale,
    dureeFilm: piste.movie_duration,
    echelleFilm: piste.movie_timescale,
  });
}

function choisirPisteVideo(info: Movie): Track {
  const piste = (info.videoTracks ?? [])[0];
  if (piste === undefined) throw new ErreurMesure("VIDEO_SANS_PISTE_VIDEO");
  return piste;
}

async function lireMetadonnees(fichier: Blob): Promise<Movie> {
  let donnees: ArrayBuffer;
  try {
    donnees = await fichier.arrayBuffer();
  } catch {
    throw new ErreurMesure("FICHIER_ILLISIBLE");
  }

  // Une promesse ne se règle qu'une fois : le premier de `onReady`, `onError`
  // ou du rejet final l'emporte, les appels suivants sont sans effet.
  return new Promise<Movie>((resoudre, rejeter) => {
    const isoFile = createFile();
    isoFile.onReady = resoudre;
    isoFile.onError = () => rejeter(new ErreurMesure("CADENCE_INCONNUE"));

    try {
      isoFile.appendBuffer(MP4BoxBuffer.fromArrayBuffer(donnees, 0));
      isoFile.flush();
    } catch {
      // Fichier refusé par mp4box : le rejet juste en dessous s'en charge.
    }

    // Pas de `moov` exploitable : mp4box n'a jamais appelé `onReady`.
    rejeter(new ErreurMesure("CADENCE_INCONNUE"));
  });
}
