"use client";

import { Camera, RefreshCw, Sparkles, X } from "@/components/Pictos";
import { useEffect, useRef, useState } from "react";

import { KpiInfo } from "@/components/KpiInfo";
import { formaterNombre } from "@/lib/metier";
import { fourchetteKcal } from "@/lib/sante/calculs";
import type { ResultatEstimation } from "@/lib/sante/operations";
import { BORNES_SANTE, LIBELLE_MAX } from "@/lib/sante/types";
import { textes } from "@/textes/fr";

const T = textes.sante.nutrition;

/** Le plus grand côté de la photo envoyée pour l'estimation, en pixels. */
const COTE_MAX = 1024;

type Refus = Exclude<ResultatEstimation, { etat: "estime" }>["etat"];

type Etat =
  | { type: "attente" }
  | { type: "en-cours" }
  | { type: "estime"; kcal: number }
  | { type: "refus"; raison: Refus };

/**
 * Réduit la photo (1 024 px au plus) et la ré-encode en JPEG dans le
 * téléphone. Le ré-encodage ne garde que les pixels : la position GPS, la date
 * et le modèle du téléphone (EXIF) ne partent pas. Rend le JPEG en base64.
 */
async function reduireEnJpeg(fichier: File): Promise<string | null> {
  try {
    const source = await createImageBitmap(fichier, { imageOrientation: "from-image" });
    const echelle = Math.min(1, COTE_MAX / Math.max(source.width, source.height));
    const toile = document.createElement("canvas");
    toile.width = Math.max(1, Math.round(source.width * echelle));
    toile.height = Math.max(1, Math.round(source.height * echelle));
    const contexte = toile.getContext("2d");
    if (contexte === null) return null;
    contexte.imageSmoothingQuality = "high";
    contexte.drawImage(source, 0, 0, toile.width, toile.height);
    source.close();
    const adresse = toile.toDataURL("image/jpeg", 0.8);
    return adresse.startsWith("data:image/jpeg;base64,") ? adresse.slice(adresse.indexOf(",") + 1) : null;
  } catch {
    return null;
  }
}

/**
 * La photo du repas, son libellé et ses kcal (D83, D84). Le téléphone propose
 * l'appareil photo ou une photo déjà prise ; l'image s'affiche en aperçu.
 *
 * Le champ fichier n'a PAS de nom : le formulaire du repas n'envoie jamais la
 * photo. Si le joueur a donné son accord (et que l'estimation est branchée),
 * une copie réduite part UNE fois vers l'IA, qui préremplit les kcal et le
 * libellé ; le joueur corrige, puis ajoute son repas. Sinon, la photo reste
 * dans le téléphone et il saisit les kcal lui-même.
 */
export function PhotoRepas({
  estimer,
  mode,
}: {
  /** L'action d'estimation, ou `null` quand elle n'est pas proposée. */
  estimer: ((image: string) => Promise<ResultatEstimation>) | null;
  mode: "estimation" | "sans-accord" | "non-branchee";
}) {
  const champ = useRef<HTMLInputElement>(null);
  const dernierFichier = useRef<File | null>(null);
  // Une photo reprise pendant une estimation : seule la plus récente compte.
  const demande = useRef(0);
  const [apercu, setApercu] = useState<string | null>(null);
  const [libelle, setLibelle] = useState("");
  const [kcal, setKcal] = useState("");
  const [etat, setEtat] = useState<Etat>({ type: "attente" });
  const [min, max] = BORNES_SANTE.kcal;
  const avecEstimation = mode === "estimation" && estimer !== null;

  // L'adresse locale de l'aperçu est libérée dès qu'elle ne sert plus.
  useEffect(
    () => () => {
      if (apercu !== null) URL.revokeObjectURL(apercu);
    },
    [apercu]
  );

  async function estimerPhoto(fichier: File) {
    if (!avecEstimation) return;
    const numero = ++demande.current;
    setEtat({ type: "en-cours" });
    const image = await reduireEnJpeg(fichier);
    const resultat: ResultatEstimation =
      image === null ? { etat: "image-invalide" } : await estimer(image).catch(() => ({ etat: "indisponible" as const }));
    if (numero !== demande.current) return;
    if (resultat.etat === "estime") {
      setKcal(String(resultat.kcal));
      setLibelle((actuel) => (actuel.trim() === "" ? resultat.libelle : actuel));
      setEtat({ type: "estime", kcal: resultat.kcal });
    } else {
      setEtat({ type: "refus", raison: resultat.etat });
    }
  }

  function choisir(fichiers: FileList | null) {
    const fichier = fichiers?.[0];
    dernierFichier.current = fichier ?? null;
    setApercu(fichier === undefined ? null : URL.createObjectURL(fichier));
    if (fichier !== undefined) void estimerPhoto(fichier);
  }

  function retirer() {
    if (champ.current !== null) champ.current.value = "";
    dernierFichier.current = null;
    demande.current += 1;
    setApercu(null);
    setEtat({ type: "attente" });
  }

  const fourchette = etat.type === "estime" ? fourchetteKcal(etat.kcal) : null;

  return (
    <div className="space-y-3" data-test="photo-repas">
      <input type="hidden" name="source" value={apercu === null ? "saisie" : "photo"} />
      <input
        ref={champ}
        id="photo-repas"
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(evenement) => choisir(evenement.target.files)}
        data-test="champ-photo"
      />
      <div>
        {apercu === null ? (
          <label htmlFor="photo-repas" className="bouton-secondaire w-full cursor-pointer" data-test="prendre-photo">
            <Camera className="size-4" aria-hidden="true" />
            {T.prendrePhoto}
          </label>
        ) : (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element -- image locale, jamais enregistrée */}
            <img src={apercu} alt="" decoding="async" className="h-44 w-full rounded-xl object-cover" data-test="apercu-photo" />
            <div className="mt-2 flex gap-2">
              <label htmlFor="photo-repas" className="bouton-secondaire flex-1 cursor-pointer text-xs">
                <Camera className="size-4" aria-hidden="true" />
                {T.reprendrePhoto}
              </label>
              <button type="button" className="bouton-secondaire text-xs" onClick={retirer} data-test="retirer-photo">
                <X className="size-4" aria-hidden="true" />
                {T.retirerPhoto}
              </button>
            </div>
          </div>
        )}
        <p className="mt-2 text-[0.7rem] text-secondaire">
          {avecEstimation ? T.photoAideIa : T.photoAide}
          {avecEstimation ? <KpiInfo id="sante.estimation" /> : null}
        </p>
      </div>

      {mode === "non-branchee" ? (
        <p className="message-attention text-xs" data-test="estimation-a-venir">
          {T.estimationNonBranchee}
        </p>
      ) : mode === "sans-accord" ? (
        <p className="text-xs text-secondaire" data-test="estimation-sans-accord">
          {T.estimationSansAccord}
          <KpiInfo id="sante.estimation" />
        </p>
      ) : null}

      {etat.type === "en-cours" ? (
        <p className="message-attention flex items-center gap-2 text-xs" role="status" data-test="estimation-en-cours">
          <Sparkles className="size-4 shrink-0 animate-pulse" aria-hidden="true" />
          {T.estimationEnCours}
        </p>
      ) : etat.type === "estime" && fourchette !== null ? (
        <p className="message-succes flex items-start gap-2 text-xs" role="status" data-test="estimation-kcal">
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {T.estime(formaterNombre(etat.kcal), formaterNombre(fourchette.bas), formaterNombre(fourchette.haut))}
        </p>
      ) : etat.type === "refus" ? (
        <div className="message-erreur space-y-2 text-xs" role="alert" data-test="estimation-refus">
          <p>{T.refus[etat.raison]}</p>
          {etat.raison === "indisponible" ? (
            <button
              type="button"
              className="bouton-secondaire text-xs"
              onClick={() => {
                if (dernierFichier.current !== null) void estimerPhoto(dernierFichier.current);
              }}
              data-test="relancer-estimation"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {T.reessayer}
            </button>
          ) : null}
        </div>
      ) : null}

      <div>
        <label className="etiquette" htmlFor="libelle-repas">
          {T.libelle}
        </label>
        <input
          id="libelle-repas"
          name="libelle"
          maxLength={LIBELLE_MAX}
          placeholder={T.libelleExemple}
          value={libelle}
          onChange={(evenement) => setLibelle(evenement.target.value)}
          className="champ"
          data-test="libelle-repas"
        />
      </div>
      <div>
        <label className="etiquette" htmlFor="kcal-repas">
          {T.kcalChamp}
        </label>
        <input
          id="kcal-repas"
          name="kcal"
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          required
          value={kcal}
          onChange={(evenement) => setKcal(evenement.target.value)}
          className="champ"
          data-test="kcal-repas"
        />
      </div>
    </div>
  );
}
