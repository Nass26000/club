"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { useRouter } from "next/navigation";

import type { Equipe } from "@/lib/club/types";
import type { DonneesEffectif } from "@/lib/effectif/depot";
import type { Composition, StatutComposition } from "@/lib/effectif/types";
import { textes } from "@/textes/fr";

import { FenetreFiche } from "./FenetreFiche";
import { GestionComposition } from "./GestionComposition";
import { ListeEffectif } from "./ListeEffectif";

type Onglet = "gestion" | "liste";

/**
 * Le module Effectif : deux onglets sur UNE source de données. Les deux
 * reçoivent les mêmes joueurs, lus une seule fois par le serveur ; après une
 * création ou une modification, `router.refresh()` relit cette source et les
 * deux onglets se mettent à jour ensemble, sans rechargement de page.
 *
 * Passer d'un onglet à l'autre ne demande rien au serveur : c'est un état
 * local, recopié dans l'adresse pour qu'un rafraîchissement retombe au même
 * endroit.
 */
export function ModuleEffectif({
  donnees,
  equipe,
  composition,
  ongletInitial,
  estResponsable,
  demoPermise,
}: {
  donnees: DonneesEffectif;
  equipe: Equipe | null;
  composition: Composition | null;
  ongletInitial: Onglet;
  estResponsable: boolean;
  demoPermise: boolean;
}) {
  const router = useRouter();
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [fiche, setFiche] = useState<string | "nouveau" | null>(null);
  const compositionModifiee = useRef(false);
  const signalerChangement = useCallback((modifie: boolean) => {
    compositionModifiee.current = modifie;
  }, []);
  const peutCreer = estResponsable || donnees.equipesEncadrees.length > 0;

  const changerOnglet = useCallback(
    (suivant: Onglet) => {
      setOnglet(suivant);
      const adresse = new URL(window.location.href);
      if (suivant === "liste") adresse.searchParams.set("onglet", "liste");
      else adresse.searchParams.delete("onglet");
      window.history.replaceState(null, "", adresse);
    },
    []
  );

  const joueursEquipe = useMemo(
    () =>
      equipe === null
        ? []
        : donnees.joueurs.filter(
            (joueur) => joueur.archiveLe === null && joueur.equipes.some((element) => element.id === equipe.id)
          ),
    [donnees.joueurs, equipe]
  );

  const statuts = useMemo(
    () =>
      new Map<string, StatutComposition>(
        (composition?.lignes ?? []).map((ligne) => [ligne.joueur, ligne.statut])
      ),
    [composition]
  );

  const joueurFiche = fiche === null || fiche === "nouveau" ? null : (donnees.joueurs.find((joueur) => joueur.id === fiche) ?? null);

  return (
    <>
      {/* L'équipe, puis les deux onglets. */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {donnees.equipes.length > 0 ? (
          <label className="flex min-w-0 flex-1 items-center gap-2">
            <span className="sr-only">{textes.module.choixEquipe}</span>
            <select
              className="champ py-2 font-semibold"
              value={equipe?.id ?? ""}
              onChange={(evenement) => {
                // Changer d'équipe recharge l'écran : on ne perd pas une composition en silence.
                if (compositionModifiee.current && !window.confirm(textes.module.quitterComposition)) {
                  evenement.target.value = equipe?.id ?? "";
                  return;
                }
                const adresse = new URLSearchParams();
                adresse.set("equipe", evenement.target.value);
                if (onglet === "liste") adresse.set("onglet", "liste");
                router.push(`/effectif?${adresse.toString()}`, { scroll: false });
              }}
              data-test="choix-equipe"
            >
              {donnees.equipes.map((element) => (
                <option key={element.id} value={element.id}>
                  {element.nom}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div className="flex w-full rounded-xl border border-secondaire/30 p-1 min-[480px]:w-auto" role="tablist">
          {(["gestion", "liste"] as const).map((valeur) => (
            <button
              key={valeur}
              type="button"
              role="tab"
              id={`onglet-${valeur}`}
              aria-controls="panneau-effectif"
              aria-selected={onglet === valeur}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors min-[480px]:flex-none ${
                onglet === valeur ? "bg-accent text-fond" : "text-secondaire"
              }`}
              onClick={() => changerOnglet(valeur)}
              data-test={onglet === valeur ? "onglet-actif" : `onglet-${valeur}`}
            >
              {valeur === "gestion" ? textes.module.ongletGestion : textes.module.ongletListe}
            </button>
          ))}
        </div>
      </div>

      <div id="panneau-effectif" role="tabpanel" aria-labelledby={`onglet-${onglet}`}>
      {onglet === "gestion" ? (
        equipe === null || composition === null ? (
          <p className="panneau text-sm text-secondaire" data-test="aucune-equipe">
            {textes.module.aucuneEquipe}
          </p>
        ) : (
          <GestionComposition
            key={`${equipe.id}-${composition.modifieLe ?? composition.origine}`}
            equipeId={equipe.id}
            joueurs={joueursEquipe}
            initiale={composition}
            peutModifier={donnees.equipesEncadrees.includes(equipe.id)}
            refonteDisponible={donnees.refonteDisponible}
            onOuvrirFiche={setFiche}
            onChangement={signalerChangement}
          />
        )
      ) : (
        <ListeEffectif
          joueurs={donnees.joueurs}
          equipes={donnees.equipes}
          statuts={statuts}
          estResponsable={estResponsable}
          refonteDisponible={donnees.refonteDisponible}
          demoPermise={demoPermise}
          onOuvrir={setFiche}
          onCreer={peutCreer ? () => setFiche("nouveau") : null}
        />
      )}
      </div>

      {fiche === null ? null : fiche !== "nouveau" && joueurFiche === null ? null : (
        <FenetreFiche
          key={fiche}
          joueur={joueurFiche}
          equipes={donnees.equipes.filter(
            (element) => estResponsable || donnees.equipesEncadrees.includes(element.id)
          )}
          equipeParDefaut={equipe?.id ?? null}
          refonteDisponible={donnees.refonteDisponible}
          onFermer={() => setFiche(null)}
        />
      )}
    </>
  );
}
