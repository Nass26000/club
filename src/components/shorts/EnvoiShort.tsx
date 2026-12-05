"use client";

import { Upload } from "@/components/Pictos";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { estCodeErreurBase } from "@/lib/club/erreurs";
import { messageErreurBase } from "@/lib/messages";
import { mettreEnLigneShortAction, preparerShortAction } from "@/lib/shorts/actions";
import { COMPARTIMENT_SHORTS_NAVIGATEUR } from "@/lib/shorts/compartiment";
import { typeDeLaVideo, verifierVideo } from "@/lib/shorts/regles";
import type { DestinationShort } from "@/lib/shorts/types";
import { clientNavigateur } from "@/lib/supabase/navigateur";
import { textes } from "@/textes/fr";

const T = textes.shorts;

function message(code: string): string {
  return messageErreurBase(estCodeErreurBase(code) ? code : "INATTENDUE");
}

/** La durée d'une vidéo, lue par le navigateur ; `null` s'il ne sait pas la lire. */
function lireDuree(fichier: File): Promise<number | null> {
  return new Promise((resoudre) => {
    const adresse = URL.createObjectURL(fichier);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    const fin = (duree: number | null) => {
      URL.revokeObjectURL(adresse);
      resoudre(duree);
    };
    video.onloadedmetadata = () => {
      // Certains WebM annoncent une durée infinie tant qu'on n'a pas cherché la fin.
      if (Number.isFinite(video.duration)) {
        fin(video.duration);
        return;
      }
      video.ontimeupdate = () => {
        video.ontimeupdate = null;
        fin(Number.isFinite(video.duration) ? video.duration : null);
      };
      video.currentTime = 1e7;
    };
    video.onerror = () => fin(null);
    video.src = adresse;
  });
}

/**
 * Envoyer un Short (D89), pour le responsable. Trois temps :
 *   1. la base enregistre le Short, encore invisible (avec la case « accord ») ;
 *   2. la vidéo part du téléphone directement vers le stockage du club (trop
 *      lourde pour passer par le serveur de l'application) ;
 *   3. la base vérifie le fichier et met le Short en ligne.
 * Il vit dans le panneau du « + » de la page Shorts (D92).
 *
 * D99 : le responsable choisit l'onglet, « Club » ou « Shorts », jamais les
 * deux. Rien n'est coché d'avance : faire sortir une vidéo du club est une
 * décision, pas un réglage par défaut.
 */
export function EnvoiShort({ surPublie }: { surPublie?: (destination: DestinationShort) => void } = {}) {
  const routeur = useRouter();
  const [fichier, setFichier] = useState<File | null>(null);
  const [duree, setDuree] = useState<number | null>(null);
  const [accord, setAccord] = useState(false);
  const [destination, setDestination] = useState<DestinationShort | null>(null);
  const [etat, setEtat] = useState<"pret" | "envoi" | "publie">("pret");
  const [erreur, setErreur] = useState<string | null>(null);

  async function choisir(nouveau: File | null) {
    setFichier(nouveau);
    setDuree(null);
    setErreur(null);
    setEtat("pret");
    if (nouveau === null) return;
    const lue = await lireDuree(nouveau);
    if (lue === null) {
      setErreur(T.lectureImpossible);
      return;
    }
    setDuree(lue);
    const refus = verifierVideo({
      type: typeDeLaVideo(nouveau.type, nouveau.name),
      poids: nouveau.size,
      duree: lue,
    });
    if (refus !== null) setErreur(message(refus));
  }

  async function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    if (fichier === null || duree === null) return;
    if (destination === null) {
      setErreur(message("SHORT_DESTINATION"));
      return;
    }
    setErreur(null);
    setEtat("envoi");
    const id = crypto.randomUUID();
    const prepare = await preparerShortAction({
      id,
      type: fichier.type,
      nom: fichier.name,
      poids: fichier.size,
      duree,
      accord,
    });
    if (!prepare.ok || prepare.chemin === undefined) {
      setErreur(message(prepare.ok ? "INATTENDUE" : prepare.code));
      setEtat("pret");
      return;
    }
    const type = typeDeLaVideo(fichier.type, fichier.name) ?? fichier.type;
    const depot = await clientNavigateur()
      .storage.from(COMPARTIMENT_SHORTS_NAVIGATEUR)
      .upload(prepare.chemin, fichier, { contentType: type, upsert: false });
    if (depot.error !== null) {
      setErreur(message("SHORT_FICHIER_ABSENT"));
      setEtat("pret");
      routeur.refresh();
      return;
    }
    const enLigne = await mettreEnLigneShortAction(id, destination);
    if (!enLigne.ok) {
      setErreur(message(enLigne.code));
      setEtat("pret");
      routeur.refresh();
      return;
    }
    setEtat("publie");
    setFichier(null);
    setDuree(null);
    setAccord(false);
    setDestination(null);
    routeur.refresh();
    surPublie?.(destination);
  }

  const refus =
    fichier === null || duree === null
      ? null
      : verifierVideo({
          type: typeDeLaVideo(fichier.type, fichier.name),
          poids: fichier.size,
          duree,
        });
  const pret =
    fichier !== null &&
    duree !== null &&
    refus === null &&
    accord &&
    destination !== null &&
    etat !== "envoi";

  return (
    <form onSubmit={envoyer} className="mt-3 space-y-3" data-test="envoi-short">
      <p className="text-xs text-secondaire">{T.regles}</p>
      <p className="text-xs text-secondaire">{T.regleLieu}</p>
      {/* Sur iPhone, ce bouton propose la photothèque ou les fichiers ; sur ordinateur, l'explorateur. */}
      <label className="bouton-secondaire w-full cursor-pointer" data-test="importer-short">
        <Upload className="size-4" aria-hidden="true" />
        {fichier === null ? T.choisirFichier : fichier.name}
        <input
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          className="sr-only"
          onChange={(e) => void choisir(e.target.files?.[0] ?? null)}
          data-test="fichier-short"
        />
      </label>
      {duree === null ? null : (
        <p className="text-xs text-secondaire" data-test="duree-short">
          {T.dureeLue(duree.toFixed(1).replace(".", ","))}
        </p>
      )}
      <fieldset className="space-y-2" data-test="destination-short">
        <legend className="text-sm font-semibold text-texte">{T.destinationTitre}</legend>
        {(
          [
            ["club", T.destinationClub, T.destinationClubAide],
            ["tous", T.destinationTous, T.destinationTousAide],
          ] as const
        ).map(([valeur, nom, aide]) => (
          <label
            key={valeur}
            className={`verre flex cursor-pointer items-start gap-3 p-3 ${destination === valeur ? "ring-1 ring-accent" : ""}`}
          >
            <input
              type="radio"
              name="destination-short"
              value={valeur}
              checked={destination === valeur}
              onChange={() => setDestination(valeur)}
              className="mt-1 size-5 shrink-0 accent-accent"
              data-test={`destination-${valeur}`}
            />
            <span>
              <span className="block text-sm font-semibold text-texte">{nom}</span>
              <span className="mt-0.5 block text-xs text-secondaire">{aide}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="flex items-start gap-3 text-sm text-texte">
        <input
          type="checkbox"
          checked={accord}
          onChange={(e) => setAccord(e.target.checked)}
          className="mt-1 size-5 shrink-0 accent-accent"
          data-test="case-accord-image"
        />
        <span>{T.accordImage}</span>
      </label>
      {erreur === null ? null : (
        <p className="message-erreur text-sm" role="alert" data-test="erreur-short">
          {erreur}
        </p>
      )}
      {etat === "publie" ? (
        <p className="message-succes text-sm" role="status" data-test="short-publie">
          {T.publie}
        </p>
      ) : null}
      <button
        type="submit"
        className="bouton-principal"
        disabled={!pret}
        data-test="publier-short"
      >
        {etat === "envoi" ? T.envoiEnCours : T.envoyer}
      </button>
    </form>
  );
}
