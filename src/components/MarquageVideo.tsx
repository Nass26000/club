"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";

import {
  cadenceAcceptable,
  ErreurMesure,
  estErreurMesure,
  formaterMesure,
  formaterNombre,
  imageDepuisTemps,
  mesureDepuisMarques,
  tempsDepuisImage,
  uniteMesurableEnVideo,
  type Cadences,
} from "@/lib/metier";
import { messageErreur } from "@/lib/messages";
import { lireCadence } from "@/lib/video/cadence";
import { textes } from "@/textes/fr";

/**
 * E17 — le marquage image par image, à l'intérieur de la saisie (XI-03).
 *
 * Deux règles non négociables, et c'est tout l'objet de cet écran :
 *
 *  1. **La cadence est LUE DANS LE FICHIER, jamais saisie.** Le formulaire
 *     avait d'abord trois champs libres — images par seconde, image de départ,
 *     image d'arrivée — et un éducateur pressé y aurait tapé « 240 » parce que
 *     c'est ce que son téléphone annonce. Or un ralenti exporté ne se lit pas
 *     à la cadence où il a été filmé, et une cadence devinée fausse la mesure
 *     sans que rien ne le signale (TRD §6).
 *  2. **Sous 120 images par seconde, on ne mesure pas.** À 30 images/s, une
 *     image dure 33 ms : sur un sprint de 4 s, c'est déjà plus que l'écart
 *     qu'on cherche à voir. La base refuse aussi, mais il vaut mieux le dire
 *     ici que faire refilmer après coup.
 *
 * Les champs envoyés au serveur sont cachés : ils ne se remplissent qu'en
 * marquant la vidéo.
 */
export function MarquageVideo({
  prefixe,
  unite,
  clubId,
}: {
  /** Suffixe des noms de champs : "" pour le joueur, "Adversaire" pour le duel. */
  prefixe: string;
  unite: string;
  clubId: string;
}) {
  const refVideo = useRef<HTMLVideoElement | null>(null);

  const [nomFichier, setNomFichier] = useState<string | null>(null);
  // Un identifiant tiré au choix du fichier : deux iPhone qui produisent chacun
  // « IMG_0001.MOV » ne se marchent plus dessus (le chemin est unique dans le
  // club). Le même fichier gardé garde le même chemin : réessayer ne double rien.
  const [idFichier, setIdFichier] = useState<string | null>(null);
  const [adresseVideo, setAdresseVideo] = useState<string | null>(null);
  const [cadences, setCadences] = useState<Cadences | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [mesurable, setMesurable] = useState(false);

  const [imageDemandee, setImageDemandee] = useState(0);
  const [imageAffichee, setImageAffichee] = useState(0);
  const [depart, setDepart] = useState<number | null>(null);
  const [arrivee, setArrivee] = useState<number | null>(null);

  const cadence = cadences?.cadenceEnregistrement ?? null;
  const imageSautee = mesurable && imageAffichee !== imageDemandee;

  useEffect(() => {
    if (adresseVideo === null) return;
    return () => URL.revokeObjectURL(adresseVideo);
  }, [adresseVideo]);

  // Numéro d'image réellement affiché, lu dans le navigateur (TRD §6) : le
  // navigateur n'affiche pas toujours l'image demandée, et il faut le dire.
  useEffect(() => {
    const video = refVideo.current;
    if (video === null || cadence === null) return;
    if (typeof video.requestVideoFrameCallback !== "function") return;

    let actif = true;
    let identifiant = 0;
    const surNouvelleImage: VideoFrameRequestCallback = (_horloge, metadonnees) => {
      setImageAffichee(imageDepuisTemps(metadonnees.mediaTime, cadence));
      if (actif) identifiant = video.requestVideoFrameCallback(surNouvelleImage);
    };
    identifiant = video.requestVideoFrameCallback(surNouvelleImage);

    return () => {
      actif = false;
      video.cancelVideoFrameCallback(identifiant);
    };
  }, [cadence, adresseVideo]);

  const allerAImage = useCallback(
    (numero: number) => {
      const video = refVideo.current;
      if (video === null || cadences === null) return;
      const dernier = Math.max(0, cadences.nombreImages - 1);
      const cible = Math.min(dernier, Math.max(0, numero));
      video.pause();
      video.currentTime = tempsDepuisImage(cible, cadences.cadenceEnregistrement);
      setImageDemandee(cible);
    },
    [cadences]
  );

  async function choisirFichier(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    setCadences(null);
    setErreur(null);
    setMesurable(false);
    setImageDemandee(0);
    setImageAffichee(0);
    setDepart(null);
    setArrivee(null);
    setAdresseVideo(null);
    setNomFichier(fichier?.name ?? null);
    setIdFichier(fichier === undefined ? null : crypto.randomUUID());
    if (fichier === undefined) return;

    try {
      const lues = await lireCadence(fichier);
      setCadences(lues);
      // Toute mesure par vidéo exige le ralenti : même borne que la base
      // (`video_cadence_suffisante`, 120 images/s), voir la règle 2 plus haut.
      if (!cadenceAcceptable(lues.cadenceEnregistrement, "sprint")) {
        throw new ErreurMesure("CADENCE_TROP_LENTE", lues.cadenceEnregistrement);
      }
      setMesurable(true);
      setAdresseVideo(URL.createObjectURL(fichier));
    } catch (probleme) {
      setErreur(messageErreur(probleme));
      // Cadence refusée : on montre quand même la vidéo, pour qu'on comprenne
      // de quel fichier on parle — mais aucune mesure n'en sortira.
      if (estErreurMesure(probleme) && probleme.code === "CADENCE_TROP_LENTE") {
        setAdresseVideo(URL.createObjectURL(fichier));
      }
    }
  }

  let mesure: { valeur: number; marge: number } | null = null;
  let erreurTemps: string | null = null;
  if (cadence !== null && depart !== null && arrivee !== null) {
    try {
      mesure = mesureDepuisMarques(depart, arrivee, cadence, unite);
    } catch (probleme) {
      erreurTemps = messageErreur(probleme);
    }
  }

  // Le chemin où la vidéo sera rangée. Borné au dossier du club : la base
  // refuse tout ce qui sort de `club/<id>/` (contrainte `video_chemin_du_club`).
  const chemin =
    nomFichier === null || idFichier === null
      ? ""
      : `club/${clubId}/${idFichier}-${nomFichier.replace(/[^\w.-]/gu, "_").slice(-120)}`;
  const complet = mesurable && mesure !== null && depart !== null && arrivee !== null;

  // Ce test ne peut pas se mesurer sur une vidéo : on le dit avant de filmer.
  if (!uniteMesurableEnVideo(unite)) {
    return (
      <p className="message-attention" data-test={`unite-sans-video${prefixe}`}>
        {textes.erreurs.uniteSansVideo}
      </p>
    );
  }

  return (
    <fieldset className="space-y-3 verre p-3">
      <legend className="px-1 text-sm text-secondaire">{textes.saisie.titreVideo}</legend>
      <p className="text-xs text-secondaire">{textes.saisie.videoAide}</p>

      <input
        type="file"
        accept="video/*"
        onChange={choisirFichier}
        className="w-full text-sm text-secondaire"
        data-test={`fichier-video${prefixe}`}
        aria-label={textes.saisie.champChemin}
      />

      {erreur === null ? null : (
        <p className="message-erreur" data-test={`erreur-video${prefixe}`}>
          {erreur}
        </p>
      )}

      {adresseVideo === null ? null : (
        <video
          ref={refVideo}
          src={adresseVideo}
          playsInline
          muted
          preload="auto"
          className="w-full rounded-xl bg-fond"
          data-test={`lecteur-video${prefixe}`}
        />
      )}

      {cadences === null ? null : (
        <p className="text-sm text-secondaire" data-test={`cadence-lue${prefixe}`}>
          {textes.saisie.cadenceLue} : {formaterNombre(cadences.cadenceEnregistrement)}{" "}
          {textes.labo.uniteCadence}
        </p>
      )}
      {/* Un ralenti exporté ne se lit pas à la vitesse où il a été filmé : on le dit. */}
      {cadences === null || cadences.cadenceLecture === cadences.cadenceEnregistrement ? null : (
        <p className="message-attention text-sm" data-test={`cadence-differente${prefixe}`}>
          {textes.labo.cadenceLectureDifferente}
        </p>
      )}

      {!mesurable ? null : (
        <>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="bouton-secondaire px-3"
              onClick={() => allerAImage(imageDemandee - 1)}
              data-test={`image-precedente${prefixe}`}
            >
              {textes.saisie.imagePrecedente}
            </button>
            <span className="tabular-nums text-sm text-texte" data-test={`image${prefixe}`}>
              {formaterNombre(imageAffichee)}
            </span>
            <button
              type="button"
              className="bouton-secondaire px-3"
              onClick={() => allerAImage(imageDemandee + 1)}
              data-test={`image-suivante${prefixe}`}
            >
              {textes.saisie.imageSuivante}
            </button>
          </div>

          {imageSautee ? (
            <p className="text-xs text-incertain" data-test={`image-sautee${prefixe}`}>
              {textes.saisie.imageSautee}
            </p>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              className="bouton-secondaire flex-1"
              onClick={() => setDepart(imageAffichee)}
              data-test={`marquer-depart${prefixe}`}
            >
              {textes.saisie.marquerDepart}
            </button>
            <button
              type="button"
              className="bouton-secondaire flex-1"
              onClick={() => setArrivee(imageAffichee)}
              data-test={`marquer-arrivee${prefixe}`}
            >
              {textes.saisie.marquerArrivee}
            </button>
          </div>

          <p className="text-sm text-secondaire" data-test={`marques${prefixe}`}>
            {textes.saisie.champImageDepart} :{" "}
            {depart === null ? "—" : formaterNombre(depart)} ·{" "}
            {textes.saisie.champImageArrivee} :{" "}
            {arrivee === null ? "—" : formaterNombre(arrivee)}
          </p>

          {erreurTemps === null ? null : (
            <p className="message-attention" data-test={`erreur-marques${prefixe}`}>
              {erreurTemps}
            </p>
          )}

          {mesure === null ? null : (
            <p className="mesure text-xl" data-test={`temps-mesure${prefixe}`}>
              {/* La marge, c'est une image d'erreur à chaque marque. */}
              {formaterMesure(mesure.valeur, unite, mesure.marge)}
            </p>
          )}
        </>
      )}

      {/* Ce que le serveur recevra. Rien ici ne se tape à la main ; `valeurVideo`
          est la mesure elle-même, calculée à partir des deux marques. */}
      {(
        [
          ["chemin", chemin],
          ["fps", cadence],
          ["imageDepart", depart],
          ["imageArrivee", arrivee],
          ["valeurVideo", mesure === null ? null : mesure.valeur],
        ] as const
      ).map(([nom, valeur]) => (
        <input
          key={nom}
          type="hidden"
          name={`${nom}${prefixe}`}
          value={complet && valeur !== null ? String(valeur) : ""}
        />
      ))}
    </fieldset>
  );
}
