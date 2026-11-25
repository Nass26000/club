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
  const pistes = info.videoTracks ?? [];
  const piste = pistes[0];
  if (piste === undefined) {
    throw new ErreurMesure("VIDEO_SANS_PISTE_VIDEO");
  }
  return piste;
}

async function lireMetadonnees(fichier: Blob): Promise<Movie> {
  let donnees: ArrayBuffer;
  try {
    donnees = await fichier.arrayBuffer();
  } catch {
    throw new ErreurMesure("FICHIER_ILLISIBLE");
  }

  return new Promise<Movie>((resoudre, rejeter) => {
    const isoFile = createFile();
    let termine = false;

    isoFile.onReady = (info) => {
      if (termine) return;
      termine = true;
      resoudre(info);
    };
    isoFile.onError = () => {
      if (termine) return;
      termine = true;
      rejeter(new ErreurMesure("CADENCE_INCONNUE"));
    };

    try {
      isoFile.appendBuffer(MP4BoxBuffer.fromArrayBuffer(donnees, 0));
      isoFile.flush();
    } catch {
      if (!termine) {
        termine = true;
        rejeter(new ErreurMesure("CADENCE_INCONNUE"));
      }
      return;
    }

    // Pas de `moov` exploitable : mp4box n'a jamais appelé `onReady`.
    if (!termine) {
      termine = true;
      rejeter(new ErreurMesure("CADENCE_INCONNUE"));
    }
  });
}
