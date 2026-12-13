"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";

import {
  cadenceAcceptable,
  ErreurMesure,
  estErreurMesure,
  formaterMesure,
  formaterNombre,
  hauteurDetente,
  imageDepuisTemps,
  margeHauteurDetente,
  tempsDepuisImage,
  tempsDepuisImages,
  type Cadences,
} from "@/lib/metier";
import { messageErreur, messageErreurMesure } from "@/lib/messages";
import { lireCadence } from "@/lib/video/cadence";
import { ChevronLeft, ChevronRight } from "@/components/Pictos";
import { textes } from "@/textes/fr";
import type { IdIndicateur } from "@/textes/indicateurs";

import { KpiInfo } from "./KpiInfo";

const MARQUE = "text-lg tabular-nums";

type ProprietesPaire = {
  terme: string;
  test: string;
  classe?: string;
  /** Le ⓘ de l'indicateur (D106), juste après le terme. */
  info?: IdIndicateur;
  children: ReactNode;
};

/** Une paire terme / valeur des panneaux du labo. */
function Paire({ terme, test, classe = "mesure", info, children }: ProprietesPaire) {
  return (
    <div>
      <dt className="text-xs text-secondaire">
        {terme}
        {info === undefined ? null : <KpiInfo id={info} />}
      </dt>
      <dd className={classe} data-test={test}>
        {children}
      </dd>
    </div>
  );
}

export function LaboDetente() {
  const refVideo = useRef<HTMLVideoElement | null>(null);

  const [nomFichier, setNomFichier] = useState<string | null>(null);
  const [adresseVideo, setAdresseVideo] = useState<string | null>(null);
  const [cadences, setCadences] = useState<Cadences | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [mesurable, setMesurable] = useState(false);

  const [imageDemandee, setImageDemandee] = useState(0);
  const [imageAffichee, setImageAffichee] = useState(0);
  const [decollage, setDecollage] = useState<number | null>(null);
  const [atterrissage, setAtterrissage] = useState<number | null>(null);

  const cadence = cadences?.cadenceEnregistrement ?? null;

  // Le navigateur n'affiche pas toujours l'image demandée : on le dit.
  const imageSautee = mesurable && imageAffichee !== imageDemandee;

  // Libère l'adresse temporaire du fichier quand on en change.
  useEffect(() => {
    if (adresseVideo === null) return;
    return () => URL.revokeObjectURL(adresseVideo);
  }, [adresseVideo]);

  // Numéro d'image réellement affiché, lu dans le navigateur (TRD §6).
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

  function reinitialiser() {
    setCadences(null);
    setErreur(null);
    setMesurable(false);
    setImageDemandee(0);
    setImageAffichee(0);
    setDecollage(null);
    setAtterrissage(null);
  }

  async function choisirFichier(evenement: ChangeEvent<HTMLInputElement>) {
    const fichier = evenement.target.files?.[0];
    reinitialiser();
    setAdresseVideo(null);
    setNomFichier(fichier?.name ?? null);
    if (fichier === undefined) return;

    try {
      const lues = await lireCadence(fichier);
      setCadences(lues);

      if (!cadenceAcceptable(lues.cadenceEnregistrement, "detente")) {
        throw new ErreurMesure("CADENCE_TROP_LENTE", lues.cadenceEnregistrement);
      }
      setMesurable(true);
      setAdresseVideo(URL.createObjectURL(fichier));
    } catch (probleme) {
      setErreur(messageErreur(probleme));
      // Cadence refusée : la vidéo reste visible, mais sans mesure possible.
      if (estErreurMesure(probleme) && probleme.code === "CADENCE_TROP_LENTE") {
        setAdresseVideo(URL.createObjectURL(fichier));
      }
    }
  }

  let mesure: { tempsDeVol: string; hauteur: string } | null = null;
  let erreurMesure: string | null = null;
  if (cadence !== null && decollage !== null && atterrissage !== null) {
    try {
      const tempsDeVol = tempsDepuisImages(decollage, atterrissage, cadence);
      mesure = {
        tempsDeVol: formaterMesure(tempsDeVol, textes.mesure.uniteSeconde, 2 / cadence),
        hauteur: formaterMesure(
          hauteurDetente(tempsDeVol) * 100,
          textes.mesure.uniteCentimetre,
          margeHauteurDetente(tempsDeVol, cadence) * 100
        ),
      };
    } catch (probleme) {
      erreurMesure = messageErreur(probleme);
    }
  }

  return (
    <div className="space-y-4">
      <section className="panneau">
        <p className="etiquette">{textes.labo.choisirFichier}</p>
        {/* Le bouton natif du navigateur s'affiche dans la langue du système
            (« Choose File »). On le cache et on met notre propre bouton, en
            français, conforme à la charte (règle L1). */}
        <label className="bouton-secondaire w-full cursor-pointer">
          <span>{textes.labo.boutonParcourir}</span>
          <input
            id="fichier-video"
            type="file"
            accept="video/*"
            className="sr-only"
            data-test="fichier-video"
            onChange={choisirFichier}
          />
        </label>
        <p className="mt-2 text-xs text-secondaire">{textes.labo.choisirFichierAide}</p>
        {nomFichier !== null ? (
          <p className="mt-2 text-sm text-secondaire" data-test="nom-fichier">
            {textes.labo.fichier} : {nomFichier}
          </p>
        ) : null}
      </section>

      {erreur !== null ? (
        <p className="message-erreur" role="alert" data-test="erreur-video">
          {erreur}
        </p>
      ) : null}

      {cadences !== null ? (
        <section className="panneau" data-test="panneau-cadence">
          <dl className="grid grid-cols-2 gap-4">
            <Paire terme={textes.labo.cadenceEnregistrement} test="cadence-enregistrement">
              {formaterNombre(cadences.cadenceEnregistrement)}{" "}
              <span className="text-sm text-secondaire">{textes.labo.uniteCadence}</span>
            </Paire>
            <Paire terme={textes.labo.nombreImages} test="nombre-images">
              {formaterNombre(cadences.nombreImages)}
            </Paire>
          </dl>
          {cadences.cadenceLecture !== cadences.cadenceEnregistrement ? (
            <div className="mt-4">
              <p className="text-xs text-secondaire">
                {textes.labo.cadenceLecture} :{" "}
                <span data-test="cadence-lecture">
                  {formaterNombre(cadences.cadenceLecture)} {textes.labo.uniteCadence}
                </span>
              </p>
              <p className="message-attention mt-2">{textes.labo.cadenceLectureDifferente}</p>
            </div>
          ) : null}
        </section>
      ) : null}

      {adresseVideo !== null ? (
        <section className="panneau">
          <video
            ref={refVideo}
            src={adresseVideo}
            className="w-full rounded-xl bg-fond"
            playsInline
            muted
            preload="auto"
            data-test="lecteur"
            onLoadedData={() => allerAImage(0)}
            onSeeked={(evenement) => {
              if (cadence === null) return;
              setImageAffichee(imageDepuisTemps(evenement.currentTarget.currentTime, cadence));
            }}
            onError={() => setErreur(messageErreurMesure("FORMAT_ILLISIBLE", null))}
          />

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              className="bouton-secondaire"
              aria-label={textes.labo.imagePrecedente}
              data-test="image-precedente"
              disabled={!mesurable}
              onClick={() => allerAImage(imageDemandee - 1)}
            >
              <ChevronLeft className="size-5" weight="fill" aria-hidden="true" />
            </button>

            <div className="text-center">
              <p className="text-xs text-secondaire">{textes.labo.imageCourante}</p>
              <p className="mesure" data-test="image-courante">
                {formaterNombre(imageAffichee)}
              </p>
            </div>

            <button
              type="button"
              className="bouton-secondaire"
              aria-label={textes.labo.imageSuivante}
              data-test="image-suivante"
              disabled={!mesurable}
              onClick={() => allerAImage(imageDemandee + 1)}
            >
              <ChevronRight className="size-5" weight="fill" aria-hidden="true" />
            </button>
          </div>

          {imageSautee ? (
            <p className="message-attention mt-3" data-test="avertissement-images">
              {textes.labo.avertissementImagesSautees}
            </p>
          ) : null}

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              className="bouton-principal"
              disabled={!mesurable}
              data-test="marquer-decollage"
              onClick={() => setDecollage(imageAffichee)}
            >
              {textes.labo.marquerDecollage}
            </button>
            <button
              type="button"
              className="bouton-principal"
              disabled={!mesurable}
              data-test="marquer-atterrissage"
              onClick={() => setAtterrissage(imageAffichee)}
            >
              {textes.labo.marquerAtterrissage}
            </button>
          </div>
        </section>
      ) : null}

      {mesurable ? (
        <section className="panneau" data-test="panneau-resultat">
          <dl className="grid grid-cols-2 gap-4">
            <Paire terme={textes.labo.decollage} test="marque-decollage" classe={MARQUE}>
              {decollage === null ? textes.mesure.nonEvalue : formaterNombre(decollage)}
            </Paire>
            <Paire terme={textes.labo.atterrissage} test="marque-atterrissage" classe={MARQUE}>
              {atterrissage === null ? textes.mesure.nonEvalue : formaterNombre(atterrissage)}
            </Paire>
          </dl>

          <hr className="my-4 border-secondaire/20" />

          {erreurMesure !== null ? (
            <p className="message-erreur" role="alert" data-test="erreur-marques">
              {erreurMesure}
            </p>
          ) : mesure === null ? (
            <p className="text-sm text-secondaire" data-test="resultat-attente">
              {textes.labo.resultatAttente}
            </p>
          ) : (
            <dl className="space-y-4">
              <Paire terme={textes.labo.tempsDeVol} test="temps-de-vol">
                {mesure.tempsDeVol}
              </Paire>
              <Paire terme={textes.labo.hauteur} test="hauteur" info="labo.hauteur">
                {mesure.hauteur}
              </Paire>
              <p className="text-xs text-secondaire">{textes.labo.controleBonSens}</p>
            </dl>
          )}

          <button
            type="button"
            className="bouton-secondaire mt-4 w-full"
            data-test="effacer-marques"
            onClick={() => {
              setDecollage(null);
              setAtterrissage(null);
            }}
          >
            {textes.labo.recommencer}
          </button>
        </section>
      ) : null}
    </div>
  );
}
