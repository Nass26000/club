"use client";

import { useState } from "react";

import type { JoueurEffectif } from "@/lib/effectif/depot";
import {
  APPROCHES,
  appliquerPreselection,
  zonesActivite,
  nettoyerConsignes,
  positionsTactiques,
  PRESELECTIONS,
  rolesComplets,
  STYLES_CONSTRUCTION,
  type Approche,
  type StyleConstruction,
  type Tactique,
} from "@/lib/effectif/tactique";
import { FORMATIONS, type Formation } from "@/lib/effectif/types";
import { ChevronLeft, ChevronRight } from "@/components/Pictos";
import { textes } from "@/textes/fr";

import { Champ } from "../Champ";

import { MessageRetour, type Retour } from "./Indicateurs";
import { PanneauRole } from "./OngletConsignes";
import { joueurCentral, TerrainTactique } from "./TerrainTactique";

/** Le pictogramme de chaque présélection, dessiné en SVG aux couleurs de la charte. */
function PictoPreselection({ id }: { id: (typeof PRESELECTIONS)[number] | null }) {
  const chemins: Record<string, string> = {
    pressing_haut: "M24 24m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M8 8l9 9M40 8l-9 9M8 40l9-9M40 40l-9-9M8 8h6M8 8v6M40 8h-6M40 8v6M8 40h6M8 40v-6M40 40h-6M40 40v-6",
    possession: "M24 10a14 14 0 1 1 -0.01 0M24 10l4-3M24 10l4 3M24 18a6 6 0 1 0 0.01 0",
    contre_attaque: "M8 36h10l8-10 8 0M30 20l6 6-6 6M8 28h8",
    bloc_equilibre: "M10 14h28M10 24h28M10 34h28M16 10v28M32 10v28",
  };
  return (
    <svg viewBox="0 0 48 48" className="size-14 text-texte" aria-hidden>
      <path d={chemins[id ?? "bloc_equilibre"] ?? ""} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * L'onglet « Tactique » (captures « OM DÉFAUT » et « Modifier la tactique »).
 * Deux vues : la tactique telle qu'elle est (nom, « Active », terrain, les
 * trois réglages), et sa modification (présélection ◀ ▶, menus déroulants
 * obligatoires, aperçu du dispositif qui suit chaque réglage).
 */
export function OngletTactique({
  tactiques,
  courante,
  setCourante,
  modifiee,
  joueurParCase,
  modifiable,
  enCours,
  message,
  onSauver,
  onAnnuler,
  onChoisir,
  onNouvelle,
  onSupprimer,
}: {
  tactiques: readonly Tactique[];
  courante: Tactique;
  setCourante: (suite: Tactique) => void;
  modifiee: boolean;
  joueurParCase: ReadonlyMap<number, JoueurEffectif>;
  modifiable: boolean;
  enCours: boolean;
  message: Retour | null;
  onSauver: (activer: boolean) => void;
  onAnnuler: () => void;
  onChoisir: (id: string) => void;
  onNouvelle: () => void;
  onSupprimer: () => void;
}) {
  const [edition, setEdition] = useState(false);
  const positions = positionsTactiques(courante);
  const [selection, setSelection] = useState<number>(() => joueurCentral(positions));

  function regler(suite: Partial<Tactique>) {
    const dispositif = suite.dispositif ?? courante.dispositif;
    const style = suite.style ?? courante.style;
    setCourante({
      ...courante,
      ...suite,
      // Un réglage changé à la main n'est plus la présélection d'origine.
      preselection: "preselection" in suite ? (suite.preselection ?? null) : null,
      consignes: nettoyerConsignes(suite.consignes ?? courante.consignes, style),
      roles: rolesComplets(dispositif, suite.roles ?? courante.roles),
    });
  }

  const indexPreselection = courante.preselection === null ? -1 : PRESELECTIONS.indexOf(courante.preselection);
  const choisirPreselection = (sens: 1 | -1) => {
    const suivante = PRESELECTIONS[(indexPreselection + sens + PRESELECTIONS.length) % PRESELECTIONS.length]!;
    setCourante(appliquerPreselection(courante, suivante));
  };

  // Toujours un joueur sélectionné (capture « Rôles ») : en bleu, sa zone
  // d'activité en vert, son rôle expliqué sous le terrain. Toucher un autre
  // joueur change la sélection.
  // Sur ordinateur, en consultation, le panneau du rôle se place à droite du
  // terrain (`.tactique-terrain-role`) : tout tient à l'écran, sans descendre.
  // En modification, le terrain est déjà dans la colonne à côté des réglages.
  const terrain = (
    <div className={edition ? undefined : "tactique-terrain-role"}>
      <p className="tactique-aide mb-2 text-xs text-secondaire">{textes.tactique.rolesAide}</p>
      <TerrainTactique
        positions={positions}
        joueurParCase={joueurParCase}
        roles={courante.roles}
        zones={zonesActivite(selection, courante)}
        selection={selection}
        onChoisir={setSelection}
        test={edition ? "apercu-dispositif" : "terrain-tactique"}
      />
      <div className="tactique-panneau-role panneau panneau-phare mt-4 p-3.5">
        <PanneauRole
          courante={courante}
          setCourante={setCourante}
          selection={selection}
          joueur={joueurParCase.get(selection)}
          poste={positions[selection]?.poste ?? null}
          modifiable={modifiable && edition}
        />
      </div>
    </div>
  );

  return (
    <div data-test="onglet-tactique">

      {/* En-tête : le nom, « Active », et les autres tactiques de l'équipe. */}
      <div className="mb-3">
        <h2 className="text-2xl" data-test="nom-tactique">{courante.nom}</h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          {courante.active ? (
            <span className="flex shrink-0 items-center gap-1 font-semibold text-accent" data-test="tactique-active">
              <span aria-hidden className="flex size-4 items-center justify-center rounded-full bg-accent text-[10px] text-fond">✓</span>
              {textes.tactique.active}
            </span>
          ) : (
            <span className="text-secondaire">{textes.tactique.inactive}</span>
          )}
          {courante.id === null ? <span className="text-xs text-secondaire">· {textes.tactique.nouvelleNonEnregistree}</span> : null}
        </p>
      </div>

      {tactiques.length > 0 || modifiable ? (
        <div className="mb-3 flex gap-2">
          {tactiques.length > 1 ? (
            <label className="min-w-0 flex-1">
              <span className="sr-only">{textes.tactique.parcourir}</span>
              {/* 16 px au moins : en dessous, l'iPhone zoome toute la page au toucher (D91). */}
              <select
                className="champ py-2 text-base"
                value={courante.id ?? ""}
                onChange={(evenement) => onChoisir(evenement.target.value)}
                data-test="parcourir-tactiques"
              >
                {courante.id === null ? <option value="">{courante.nom}</option> : null}
                {tactiques.map((tactique) => (
                  <option key={tactique.id} value={tactique.id ?? ""}>
                    {tactique.nom}{tactique.active ? ` · ${textes.tactique.active}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {modifiable && courante.id !== null ? (
            <button type="button" className="bouton-secondaire shrink-0 px-3 py-2 text-sm" onClick={onNouvelle} data-test="nouvelle-tactique">
              {textes.tactique.nouvelle}
            </button>
          ) : null}
        </div>
      ) : null}

      {!edition ? (
        <>
          {terrain}
          <dl className="grille-chiffres grille-trois mt-5" data-test="reglages-tactique">
            {([
              [textes.tactique.dispositif, courante.dispositif, "valeur-dispositif"],
              [textes.tactique.styleConstruction, textes.styles[courante.style], undefined],
              [textes.tactique.approcheDefensive, textes.approches[courante.approche], undefined],
            ] as const).map(([libelle, valeur, test]) => (
              <div key={libelle}>
                <dt className="text-xs text-secondaire">{libelle}</dt>
                <dd className="mt-1.5 text-lg font-bold tracking-tight text-texte" data-test={test}>{valeur}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-center text-xs text-secondaire">{textes.tactique.lienComposition}</p>
          {modifiable ? (
            <button type="button" className="bouton-principal mt-5" onClick={() => setEdition(true)} data-test="modifier-tactique">
              {textes.tactique.modifier}
            </button>
          ) : (
            <p className="mt-3 text-center text-xs text-secondaire">{textes.tactique.lectureSeule}</p>
          )}
        </>
      ) : (
        <div className="grid gap-4 large:grid-cols-2" data-test="edition-tactique">
          <div className="space-y-3">
            <Champ id="nom-tactique" libelle={textes.tactique.nom}>
              <input
                id="nom-tactique"
                className="champ"
                maxLength={40}
                value={courante.nom}
                onChange={(evenement) => setCourante({ ...courante, nom: evenement.target.value })}
                data-test="champ-nom-tactique"
              />
            </Champ>

            {/* Présélection tactique : ◀ nom ▶, description, pictogramme. */}
            <section className="panneau p-4" data-test="preselection">
              <h3 className="text-sm text-texte">{textes.tactique.preselection}</h3>
              <div className="mt-2 flex items-center justify-between gap-2">
                <button type="button" className="bouton-fleche" onClick={() => choisirPreselection(-1)} aria-label={textes.tactique.preselectionPrecedente} data-test="preselection-precedente"><ChevronLeft className="size-5" weight="fill" aria-hidden="true" /></button>
                <span className="min-w-0 flex-1 text-center font-titre text-base font-bold tracking-tight text-texte" data-test="nom-preselection">
                  {courante.preselection === null ? textes.tactique.preselectionPersonnalisee : textes.preselections[courante.preselection].nom}
                </span>
                <button type="button" className="bouton-fleche" onClick={() => choisirPreselection(1)} aria-label={textes.tactique.preselectionSuivante} data-test="preselection-suivante"><ChevronRight className="size-5" weight="fill" aria-hidden="true" /></button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="shrink-0"><PictoPreselection id={courante.preselection} /></span>
                <p className="text-sm text-texte/90">
                  {courante.preselection === null ? textes.tactique.preselectionAide : textes.preselections[courante.preselection].description}
                </p>
              </div>
            </section>

            {/* Les trois réglages, en menus déroulants obligatoires. */}
            <div className="divide-y divide-secondaire/20 verre">
              <Champ id="dispositif" libelle={textes.tactique.dispositif} className="px-3 py-2.5">
                <select id="dispositif" className="champ py-2.5 font-semibold" required value={courante.dispositif} onChange={(e) => regler({ dispositif: e.target.value as Formation })} data-test="choix-dispositif">
                  {FORMATIONS.map((formation) => <option key={formation} value={formation}>{formation}</option>)}
                </select>
              </Champ>
              <Champ id="style" libelle={textes.tactique.styleConstruction} className="px-3 py-2.5">
                <select id="style" className="champ py-2.5 font-semibold" required value={courante.style} onChange={(e) => regler({ style: e.target.value as StyleConstruction })} data-test="choix-style">
                  {STYLES_CONSTRUCTION.map((style) => <option key={style} value={style}>{textes.styles[style]}</option>)}
                </select>
              </Champ>
              <Champ id="approche" libelle={textes.tactique.approcheDefensive} className="px-3 py-2.5">
                <select id="approche" className="champ py-2.5 font-semibold" required value={courante.approche} onChange={(e) => regler({ approche: e.target.value as Approche })} data-test="choix-approche">
                  {APPROCHES.map((approche) => <option key={approche} value={approche}>{textes.approches[approche]}</option>)}
                </select>
              </Champ>
            </div>
          </div>

          <section aria-labelledby="titre-apercu">
            <h3 id="titre-apercu" className="mb-1 text-sm text-texte">{textes.tactique.apercu}</h3>
            {terrain}
          </section>

          <div className="space-y-2 large:col-span-2">
            <MessageRetour message={message} test="message-tactique" />
            <button type="button" className="bouton-principal" disabled={enCours || (!modifiee && courante.id !== null)} onClick={() => onSauver(false)} data-test="sauvegarder-tactique">
              {enCours ? textes.tactique.sauvegarde : textes.tactique.sauvegarder}
            </button>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="bouton-secondaire flex-1" onClick={() => { onAnnuler(); setEdition(false); }} data-test="retour-tactique">
                {modifiee ? textes.tactique.annuler : textes.tactique.retour}
              </button>
              {!courante.active ? (
                <button type="button" className="bouton-secondaire flex-1" disabled={enCours} onClick={() => onSauver(true)} data-test="activer-tactique">
                  {textes.tactique.activer}
                </button>
              ) : null}
            </div>
            {courante.id !== null && tactiques.length > 1 ? (
              <button type="button" className="bouton-secondaire w-full text-erreur" disabled={enCours} onClick={onSupprimer} data-test="supprimer-tactique">
                {textes.tactique.supprimer}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
