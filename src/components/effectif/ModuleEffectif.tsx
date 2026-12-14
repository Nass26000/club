"use client";

import { OngletVisible } from "@/components/OngletVisible";
import { useCallback, useMemo, useRef, useState, useTransition } from "react";

import { useRouter } from "next/navigation";

import type { Equipe } from "@/lib/club/types";
import type { EvenementComportement } from "@/lib/comportement/types";
import { sauverTactique, supprimerTactique } from "@/lib/effectif/actions";
import { changerFormation } from "@/lib/effectif/composition";
import type { DonneesEffectif, JoueurEffectif } from "@/lib/effectif/depot";
import { tactiqueParDefaut, type Tactique } from "@/lib/effectif/tactique";
import type { Composition, StatutComposition } from "@/lib/effectif/types";
import { changerOngletSurPlace } from "@/lib/interface/onglet";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { FenetreFiche } from "./FenetreFiche";
import { ClipboardList, Liste, Strategie, TriangleAlert, UsersRound, type Icone } from "@/components/Pictos";
import { GestionComposition } from "./GestionComposition";
import { MessageRetour, type Retour } from "./Indicateurs";
import { ListeEffectif } from "./ListeEffectif";
import { OngletConsignes } from "./OngletConsignes";
import { OngletEvenements } from "./OngletEvenements";
import { OngletTactique } from "./OngletTactique";

export type Onglet = "gestion" | "liste" | "tactique" | "consignes" | "evenements";
/** D100 : « Événements », pour le staff seulement, à la place de l'ancien « Rôles ». */
const ICONE_ONGLET = {
  gestion: UsersRound,
  liste: Liste,
  tactique: Strategie,
  consignes: ClipboardList,
  evenements: TriangleAlert,
} as const satisfies Record<Onglet, Icone>;
const ONGLETS: readonly Onglet[] = ["gestion", "liste", "tactique", "consignes", "evenements"];

/**
 * Le module Effectif : quatre onglets sur UNE source de données. Tous
 * reçoivent les mêmes joueurs, lus une seule fois par le serveur ; après une
 * création ou une modification, `router.refresh()` relit cette source et les
 * onglets se mettent à jour ensemble, sans rechargement de page.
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
  evenements,
}: {
  donnees: DonneesEffectif;
  equipe: Equipe | null;
  composition: Composition | null;
  /** Les tactiques enregistrées de l'équipe (D72). */
  tactiques: Tactique[];
  ongletInitial: Onglet;
  estResponsable: boolean;
  demoPermise: boolean;
  /** Les événements de comportement lisibles (D100) ; `"pas-a-jour"` sans la 0024. */
  evenements: EvenementComportement[] | "pas-a-jour" | "erreur";
}) {
  const router = useRouter();
  const peutCreer = estResponsable || donnees.equipesEncadrees.length > 0;
  // Un joueur n'a pas d'onglet « Événements » (D100) : il retombe sur la Composition.
  const [onglet, setOnglet] = useState<Onglet>(
    ongletInitial === "evenements" && !peutCreer ? "gestion" : ongletInitial
  );
  const [fiche, setFiche] = useState<string | "nouveau" | null>(null);
  const compositionModifiee = useRef(false);
  const signalerChangement = useCallback((modifie: boolean) => {
    compositionModifiee.current = modifie;
  }, []);
  const encadre = equipe !== null && donnees.equipesEncadrees.includes(equipe.id);

  // ---- La tactique : partagée par les onglets Tactique et Consignes ----
  const tactiqueInitiale = useMemo(
    () =>
      tactiques.find((t) => t.active) ??
      tactiques[0] ??
      tactiqueParDefaut(composition?.formation ?? "4-3-3", textes.tactique.nomParDefaut),
    [tactiques, composition]
  );
  const [reference, setReference] = useState<Tactique>(tactiqueInitiale);
  const [tactique, setTactique] = useState<Tactique>(tactiqueInitiale);
  const [messageTactique, setMessageTactique] = useState<Retour | null>(null);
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
        const suivante = tactiques.find((t) => t.id !== id) ?? tactiqueParDefaut(tactique.dispositif, textes.tactique.nomParDefaut);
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
      changerOngletSurPlace(suivant === "gestion" ? null : suivant);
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
      {/* L'équipe, puis les onglets. */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {donnees.equipes.length === 1 ? (
          // Une seule équipe (D114) : rien à choisir, on dit laquelle.
          <p className="rangee-reglage w-full" data-test="equipe-unique">
            {textes.module.choixEquipe}
            <span className="font-semibold text-texte">{donnees.equipes[0]?.nom}</span>
          </p>
        ) : null}
        {donnees.equipes.length > 1 ? (
          <label className="rangee-reglage w-full">
            {textes.module.choixEquipe}
            <select
              className="champ"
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
        <div className="effectif-onglets w-full" role="tablist">
          {ONGLETS.filter((valeur) => valeur !== "evenements" || peutCreer).map((valeur) => (
            <button
              key={valeur}
              type="button"
              role="tab"
              id={`onglet-${valeur}`}
              aria-controls="panneau-effectif"
              aria-selected={onglet === valeur}
              className={`onglet-module ${onglet === valeur ? "onglet-module-actif" : ""}`}
              onClick={() => changerOnglet(valeur)}
              data-test={onglet === valeur ? "onglet-actif" : `onglet-${valeur}`}
            >
              {(() => {
                const Dessin = ICONE_ONGLET[valeur];
                return <Dessin className="size-5" weight={onglet === valeur ? "fill" : undefined} aria-hidden="true" />;
              })()}
              {valeur === "gestion"
                ? textes.tactique.ongletComposition
                : valeur === "liste"
                  ? textes.module.ongletListe
                  : valeur === "tactique"
                    ? textes.tactique.ongletTactique
                    : valeur === "consignes"
                      ? textes.tactique.ongletConsignes
                      : textes.comportement.onglet}
            </button>
          ))}
          <OngletVisible cle={onglet} />
        </div>
      </div>

      <div id="panneau-effectif" role="tabpanel" aria-labelledby={`onglet-${onglet}`}>
      {onglet === "gestion" ? (
        equipe === null || composition === null ? (
          <p className="panneau etat-vide" data-test="aucune-equipe">
            {textes.module.aucuneEquipe}
          </p>
        ) : (
          <GestionComposition
            key={`${equipe.id}-${composition.modifieLe ?? composition.origine}`}
            equipeId={equipe.id}
            joueurs={joueursEquipe}
            initiale={composition}
            peutModifier={donnees.equipesEncadrees.includes(equipe.id)}
            onOuvrirFiche={setFiche}
            onChangement={signalerChangement}
            formationImposee={tactiques.find((t) => t.active)?.dispositif ?? null}
            evenements={Array.isArray(evenements) ? evenements : null}
          />
        )
      ) : onglet === "tactique" || onglet === "consignes" ? (
        equipe === null ? (
          <p className="panneau etat-vide">{textes.module.aucuneEquipe}</p>
        ) : onglet === "tactique" ? (
          <OngletTactique
            tactiques={tactiques}
            courante={tactique}
            setCourante={changerTactique}
            modifiee={tactiqueModifiee}
            joueurParCase={joueurParCase}
            modifiable={encadre}
            enCours={enCoursTactique}
            message={messageTactique}
            onSauver={enregistrerTactique}
            onAnnuler={() => {
              setTactique(reference);
              setMessageTactique(null);
            }}
            onChoisir={(id) => {
              const choisie = tactiques.find((t) => t.id === id);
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
            />
            {encadre && (tactiqueModifiee || messageTactique !== null) ? (
              <div className="barre-enregistrement mt-4" data-test="barre-consignes">
                <MessageRetour message={messageTactique} classe="mb-2" test="message-tactique" />
                {tactiqueModifiee ? (
                  <div className="flex gap-2">
                    <button type="button" className="bouton-secondaire flex-1" disabled={enCoursTactique} onClick={() => { setTactique(reference); setMessageTactique(null); }} data-test="annuler-consignes">
                      {textes.tactique.annuler}
                    </button>
                    <button type="button" className="bouton-principal flex-1" disabled={enCoursTactique} onClick={() => enregistrerTactique(false)} data-test="sauvegarder-consignes">
                      {enCoursTactique ? textes.tactique.sauvegarde : textes.tactique.sauvegarder}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        )
      ) : onglet === "evenements" ? (
        <OngletEvenements joueurs={joueursEquipe} evenements={evenements} />
      ) : (
        <ListeEffectif
          joueurs={donnees.joueurs}
          equipes={donnees.equipes}
          statuts={statuts}
          estResponsable={estResponsable}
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
          onFermer={() => setFiche(null)}
        />
      )}
    </>
  );
}
