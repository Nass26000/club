"use client";

import { useCallback, useMemo, useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import type { Equipe } from "@/lib/club/types";
import { sauverTactique, supprimerTactique } from "@/lib/effectif/actions";
import { changerFormation } from "@/lib/effectif/composition";
import type { DonneesEffectif, JoueurEffectif } from "@/lib/effectif/depot";
import { tactiqueParDefaut, type Tactique } from "@/lib/effectif/tactique";
import type { Composition, StatutComposition } from "@/lib/effectif/types";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { FenetreFiche } from "./FenetreFiche";
import { GestionComposition } from "./GestionComposition";
import { ListeEffectif } from "./ListeEffectif";
import { OngletConsignes } from "./OngletConsignes";
import { OngletTactique } from "./OngletTactique";

export type Onglet = "gestion" | "liste" | "tactique" | "consignes";
const ONGLETS: readonly Onglet[] = ["gestion", "liste", "tactique", "consignes"];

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
  tactiques,
}: {
  donnees: DonneesEffectif;
  equipe: Equipe | null;
  composition: Composition | null;
  /** Les tactiques enregistrées de l'équipe ; `null` tant que la migration 0011 manque. */
  tactiques: Tactique[] | null;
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
  const encadre = equipe !== null && donnees.equipesEncadrees.includes(equipe.id);

  // ---- La tactique : partagée par les onglets Tactique et Consignes ----
  const tactiqueInitiale = useMemo(
    () =>
      tactiques?.find((t) => t.active) ??
      tactiques?.[0] ??
      tactiqueParDefaut(composition?.formation ?? "4-3-3", textes.tactique.nomParDefaut),
    [tactiques, composition]
  );
  const [reference, setReference] = useState<Tactique>(tactiqueInitiale);
  const [tactique, setTactique] = useState<Tactique>(tactiqueInitiale);
  const [messageTactique, setMessageTactique] = useState<{ type: "ok" | "erreur"; texte: string } | null>(null);
  const [enCoursTactique, demarrerTactique] = useTransition();
  const tactiqueModifiee = JSON.stringify(tactique) !== JSON.stringify(reference);

  const changerTactique = useCallback((suite: Tactique) => {
    setTactique(suite);
    setMessageTactique(null);
  }, []);

  function enregistrerTactique(activer: boolean) {
    if (equipe === null) return;
    demarrerTactique(async () => {
      try {
        const resultat = await sauverTactique({ equipeId: equipe.id, tactique, activer });
        if (resultat.ok) {
          const enregistree = { ...tactique, id: resultat.valeur, active: tactique.active || activer };
          setTactique(enregistree);
          setReference(enregistree);
          setMessageTactique({ type: "ok", texte: textes.tactique.enregistree });
          router.refresh();
        } else {
          setMessageTactique({
            type: "erreur",
            texte: messageErreurBase(resultat.code === "SAISIE_INVALIDE" ? "TACTIQUE_INVALIDE" : resultat.code),
          });
        }
      } catch {
        setMessageTactique({ type: "erreur", texte: textes.module.erreurReseau });
      }
    });
  }

  function effacerTactique() {
    if (tactique.id === null || !window.confirm(textes.tactique.confirmerSuppression)) return;
    const id = tactique.id;
    demarrerTactique(async () => {
      const resultat = await supprimerTactique(id).catch(() => null);
      if (resultat?.ok === true) {
        const suivante = (tactiques ?? []).find((t) => t.id !== id) ?? tactiqueParDefaut(tactique.dispositif, textes.tactique.nomParDefaut);
        setTactique(suivante);
        setReference(suivante);
        router.refresh();
      } else {
        setMessageTactique({ type: "erreur", texte: resultat === null ? textes.module.erreurReseau : messageErreurBase(resultat.code === "SAISIE_INVALIDE" ? "INATTENDUE" : resultat.code) });
      }
    });
  }

  // Qui joue sur chaque case du dispositif de la tactique (titulaires de la composition).
  const joueurParCase = useMemo(() => {
    const parId = new Map(donnees.joueurs.map((joueur) => [joueur.id, joueur]));
    const lignes = changerFormation(composition?.lignes ?? [], tactique.dispositif, (id) => parId.get(id)?.postes ?? []);
    const carte = new Map<number, JoueurEffectif>();
    for (const ligne of lignes) {
      const joueur = parId.get(ligne.joueur);
      if (ligne.statut === "titulaire" && ligne.emplacement !== null && joueur !== undefined) carte.set(ligne.emplacement, joueur);
    }
    return carte;
  }, [donnees.joueurs, composition, tactique.dispositif]);

  const changerOnglet = useCallback(
    (suivant: Onglet) => {
      setOnglet(suivant);
      const adresse = new URL(window.location.href);
      if (suivant === "gestion") adresse.searchParams.delete("onglet");
      else adresse.searchParams.set("onglet", suivant);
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
                if ((compositionModifiee.current || tactiqueModifiee) && !window.confirm(textes.module.quitterComposition)) {
                  evenement.target.value = equipe?.id ?? "";
                  return;
                }
                const adresse = new URLSearchParams();
                adresse.set("equipe", evenement.target.value);
                if (onglet !== "gestion") adresse.set("onglet", onglet);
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
        <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-secondaire/30 p-1" role="tablist">
          {ONGLETS.map((valeur) => (
            <button
              key={valeur}
              type="button"
              role="tab"
              id={`onglet-${valeur}`}
              aria-controls="panneau-effectif"
              aria-selected={onglet === valeur}
              className={`rounded-lg px-2 py-2 text-sm font-semibold transition-colors ${
                onglet === valeur ? "bg-accent text-fond" : "text-secondaire"
              }`}
              onClick={() => changerOnglet(valeur)}
              data-test={onglet === valeur ? "onglet-actif" : `onglet-${valeur}`}
            >
              {valeur === "gestion"
                ? textes.tactique.ongletComposition
                : valeur === "liste"
                  ? textes.module.ongletListe
                  : valeur === "tactique"
                    ? textes.tactique.ongletTactique
                    : textes.tactique.ongletConsignes}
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
            formationImposee={tactiques?.some((t) => t.active) === true ? tactiques.find((t) => t.active)!.dispositif : null}
          />
        )
      ) : onglet === "tactique" || onglet === "consignes" ? (
        equipe === null ? (
          <p className="panneau text-sm text-secondaire">{textes.module.aucuneEquipe}</p>
        ) : onglet === "tactique" ? (
          <OngletTactique
            tactiques={tactiques ?? []}
            courante={tactique}
            setCourante={changerTactique}
            modifiee={tactiqueModifiee}
            joueurParCase={joueurParCase}
            modifiable={encadre}
            migrationJouee={tactiques !== null}
            enCours={enCoursTactique}
            message={messageTactique}
            onSauver={enregistrerTactique}
            onAnnuler={() => {
              setTactique(reference);
              setMessageTactique(null);
            }}
            onChoisir={(id) => {
              const choisie = (tactiques ?? []).find((t) => t.id === id);
              if (choisie === undefined) return;
              if (tactiqueModifiee && !window.confirm(textes.module.quitterSansEnregistrer)) return;
              setTactique(choisie);
              setReference(choisie);
              setMessageTactique(null);
            }}
            onNouvelle={() => {
              if (tactiqueModifiee && !window.confirm(textes.module.quitterSansEnregistrer)) return;
              const nouvelle = { ...tactiqueParDefaut(tactique.dispositif, textes.tactique.nomNouvelle), active: false };
              setTactique(nouvelle);
              setReference(nouvelle);
              setMessageTactique(null);
            }}
            onSupprimer={effacerTactique}
          />
        ) : (
          <>
            <OngletConsignes
              courante={tactique}
              setCourante={changerTactique}
              joueurParCase={joueurParCase}
              modifiable={encadre}
              migrationJouee={tactiques !== null}
            />
            {encadre && (tactiqueModifiee || messageTactique !== null) ? (
              <div className="barre-enregistrement mt-4" data-test="barre-consignes">
                {messageTactique === null ? null : (
                  <p className={`mb-2 text-sm ${messageTactique.type === "ok" ? "text-accent" : "text-erreur"}`} role="alert" data-test="message-tactique">
                    {messageTactique.texte}
                  </p>
                )}
                {tactiqueModifiee ? (
                  <div className="flex gap-2">
                    <button type="button" className="bouton-secondaire flex-1" disabled={enCoursTactique} onClick={() => { setTactique(reference); setMessageTactique(null); }} data-test="annuler-consignes">
                      {textes.tactique.annuler}
                    </button>
                    <button type="button" className="bouton-principal flex-1" disabled={enCoursTactique || tactiques === null} onClick={() => enregistrerTactique(false)} data-test="sauvegarder-consignes">
                      {enCoursTactique ? textes.tactique.sauvegarde : textes.tactique.sauvegarder}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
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
