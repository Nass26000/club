"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { enleverPhoto, envoyerPhoto, type Resultat } from "@/lib/effectif/actions";
import { textes } from "@/textes/fr";

/**
 * Côté du carré envoyé : la photo s'affiche au plus sur 112 points, soit 336
 * pixels sur un iPhone à densité 3 (12 Pro Max) ; 512 px restent nets, et légers.
 */
const COTE = 512;
/** Qualité de l'encodage (D91) : 0,9 garde les détails d'un visage, pour quelques Ko. */
const QUALITE = 0.9;

/**
 * Choisir ou prendre la photo d'un joueur (D65).
 *
 * La photo du téléphone pèse plusieurs Mo : on la recadre en carré et on la
 * réduit à 512 px DANS LE NAVIGATEUR, avant l'envoi. Ce qui part fait quelques
 * dizaines de Ko : l'envoi est rapide même en bord de terrain, et l'affichage
 * dans l'effectif aussi.
 */
export function ChoixPhoto({ joueurId, aUnePhoto }: { joueurId: string; aUnePhoto: boolean }) {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [enCours, demarrer] = useTransition();
  const [illisible, setIllisible] = useState(false);

  /**
   * La fiche se recharge ensuite à l'adresse qui porte le bandeau (« photo
   * enregistrée » ou « retirée ») ou le message d'erreur (`?erreur=…`). La
   * navigation reste dans la transition : le bouton dit « Envoi… » jusqu'au bout.
   */
  function suivre(resultat: Resultat, succes: string, siInvalide: string) {
    const adresse = resultat.ok
      ? `/joueurs/${joueurId}?${succes}`
      : resultat.code === "AUCUN_CLUB_ACTIF"
        ? "/accueil"
        : resultat.code === "SAISIE_INVALIDE"
          ? siInvalide
          : `/joueurs/${joueurId}?erreur=${resultat.code}`;
    demarrer(() => router.push(adresse));
  }

  async function envoyer(fichier: File) {
    setIllisible(false);
    const image = await reduire(fichier);
    if (image === null) {
      setIllisible(true);
      return;
    }
    const donnees = new FormData();
    donnees.set("joueurId", joueurId);
    donnees.set("photo", image, "photo");
    const siInvalide = `/joueurs/${joueurId}?erreur=FICHE_JOUEUR_INVALIDE`;
    demarrer(async () => suivre(await envoyerPhoto(donnees), "photo=1", siInvalide));
  }

  return (
    <div className="mt-3">
      <input
        ref={champ}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(evenement) => {
          const fichier = evenement.target.files?.[0];
          evenement.target.value = "";
          if (fichier !== undefined) void envoyer(fichier);
        }}
        data-test="champ-photo"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="bouton-secondaire px-3 py-2 text-sm"
          disabled={enCours}
          onClick={() => champ.current?.click()}
          data-test="choisir-photo"
        >
          {enCours
            ? textes.fiche.photoEnvoi
            : aUnePhoto
              ? textes.fiche.photoChanger
              : textes.fiche.photoChoisir}
        </button>
        {aUnePhoto ? (
          <button
            type="button"
            className="bouton-secondaire px-3 py-2 text-sm text-secondaire"
            disabled={enCours}
            onClick={() =>
              demarrer(async () =>
                suivre(await enleverPhoto(joueurId), "photo=0", "/effectif?erreur=ACCES_REFUSE")
              )
            }
            data-test="retirer-photo"
          >
            {textes.fiche.photoRetirer}
          </button>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-secondaire">{textes.fiche.photoAide}</p>
      {illisible ? (
        <p className="mt-2 text-xs text-erreur" data-test="photo-illisible">
          {textes.fiche.photoIllisible}
        </p>
      ) : null}
    </div>
  );
}

/** Recadre au centre, réduit à 512 px, encode en WebP (JPEG si le navigateur ne sait pas). */
export async function reduire(fichier: File): Promise<Blob | null> {
  try {
    const source = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    const cote = Math.min(source.width, source.height);
    const toile = document.createElement("canvas");
    toile.width = COTE;
    toile.height = COTE;
    const contexte = toile.getContext("2d");
    if (contexte === null) return null;
    contexte.imageSmoothingQuality = "high";
    contexte.drawImage(
      source,
      (source.width - cote) / 2,
      (source.height - cote) / 2,
      cote,
      cote,
      0,
      0,
      COTE,
      COTE
    );
    source.close();

    const webp = await versBlob(toile, "image/webp");
    if (webp !== null && webp.type === "image/webp") return webp;
    return versBlob(toile, "image/jpeg");
  } catch {
    return null;
  }
}

function versBlob(toile: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resoudre) => toile.toBlob(resoudre, type, QUALITE));
}
