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
import { textes } from "@/textes/fr";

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
  migrationJouee,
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
  migrationJouee: boolean;
  enCours: boolean;
  message: { type: "ok" | "erreur"; texte: string } | null;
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
  const terrain = (
    <>
      <p className="mb-2 text-xs text-secondaire">{textes.tactique.rolesAide}</p>
      <TerrainTactique
        positions={positions}
        joueurParCase={joueurParCase}
        roles={courante.roles}
        zones={zonesActivite(selection, courante)}
        selection={selection}
        onChoisir={setSelection}
        test={edition ? "apercu-dispositif" : "terrain-tactique"}
      />
      <div className="mt-3 rounded-2xl border border-cyan/50 bg-carte p-3">
        <PanneauRole
          courante={courante}
          setCourante={setCourante}
          selection={selection}
          joueur={joueurParCase.get(selection)}
          poste={positions[selection]?.poste ?? null}
          modifiable={modifiable && edition}
        />
      </div>
    </>
  );

  return (
    <div data-test="onglet-tactique">
      {!migrationJouee ? <p className="message-attention mb-3">{textes.tactique.migrationAJouer}</p> : null}

      {/* En-tête : le nom, « Active », et les autres tactiques de l'équipe. */}
      <div className="mb-3 text-center">
        <h2 className="text-2xl text-texte" data-test="nom-tactique">{courante.nom}</h2>
        <p className="mt-1 flex items-center justify-center gap-2 text-sm">
          {courante.active ? (
            <span className="flex items-center gap-1 font-semibold text-accent" data-test="tactique-active">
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
            <label className="flex-1">
              <span className="sr-only">{textes.tactique.parcourir}</span>
              <select
                className="champ py-2 text-sm"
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
          {modifiable && migrationJouee && courante.id !== null ? (
            <button type="button" className="bouton-secondaire shrink-0 px-3 py-2 text-sm" onClick={onNouvelle} data-test="nouvelle-tactique">
              {textes.tactique.nouvelle}
            </button>
          ) : null}
        </div>
      ) : null}

      {!edition ? (
        <>
          {terrain}
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center" data-test="reglages-tactique">
            <div>
              <dt className="text-xs text-secondaire">{textes.tactique.dispositif}</dt>
              <dd className="mt-1 font-titre text-lg font-black italic text-texte" data-test="valeur-dispositif">{courante.dispositif}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.tactique.styleConstruction}</dt>
              <dd className="mt-1 font-titre text-lg font-black italic text-texte">{textes.styles[courante.style]}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.tactique.approcheDefensive}</dt>
              <dd className="mt-1 font-titre text-lg font-black italic text-texte">{textes.approches[courante.approche]}</dd>
            </div>
          </dl>
          <p className="mt-3 text-center text-xs text-secondaire">{textes.tactique.lienComposition}</p>
          {modifiable ? (
            <button type="button" className="bouton-principal mx-auto mt-4 max-w-xs" onClick={() => setEdition(true)} data-test="modifier-tactique">
              {textes.tactique.modifier}
            </button>
          ) : (
            <p className="mt-3 text-center text-xs text-secondaire">{textes.tactique.lectureSeule}</p>
          )}
        </>
      ) : (
        <div className="grid gap-4 large:grid-cols-2" data-test="edition-tactique">
          <div className="space-y-3">
            <div>
              <label className="etiquette" htmlFor="nom-tactique">{textes.tactique.nom}</label>
              <input
                id="nom-tactique"
                className="champ"
                maxLength={40}
                value={courante.nom}
                onChange={(evenement) => setCourante({ ...courante, nom: evenement.target.value })}
                data-test="champ-nom-tactique"
              />
            </div>

            {/* Présélection tactique : ◀ nom ▶, description, pictogramme. */}
            <section className="rounded-2xl border border-accent/50 bg-fond/60 p-3" data-test="preselection">
              <h3 className="text-sm text-texte">{textes.tactique.preselection}</h3>
              <div className="mt-2 flex items-center justify-between gap-2">
                <button type="button" className="bouton-fleche" onClick={() => choisirPreselection(-1)} aria-label={textes.tactique.preselectionPrecedente} data-test="preselection-precedente">◀</button>
                <span className="min-w-0 flex-1 text-center font-titre text-base font-black uppercase italic text-texte" data-test="nom-preselection">
                  {courante.preselection === null ? textes.tactique.preselectionPersonnalisee : textes.preselections[courante.preselection].nom}
                </span>
                <button type="button" className="bouton-fleche" onClick={() => choisirPreselection(1)} aria-label={textes.tactique.preselectionSuivante} data-test="preselection-suivante">▶</button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="shrink-0"><PictoPreselection id={courante.preselection} /></span>
                <p className="text-sm text-texte/90">
                  {courante.preselection === null ? textes.tactique.preselectionAide : textes.preselections[courante.preselection].description}
                </p>
              </div>
            </section>

            {/* Les trois réglages, en menus déroulants obligatoires. */}
            <div className="divide-y divide-secondaire/20 rounded-2xl border border-secondaire/20">
              <Reglage id="dispositif" libelle={textes.tactique.dispositif}>
                <select id="dispositif" className="champ py-2.5 font-semibold" required value={courante.dispositif} onChange={(e) => regler({ dispositif: e.target.value as Formation })} data-test="choix-dispositif">
                  {FORMATIONS.map((formation) => <option key={formation} value={formation}>{formation}</option>)}
                </select>
              </Reglage>
              <Reglage id="style" libelle={textes.tactique.styleConstruction}>
                <select id="style" className="champ py-2.5 font-semibold" required value={courante.style} onChange={(e) => regler({ style: e.target.value as StyleConstruction })} data-test="choix-style">
                  {STYLES_CONSTRUCTION.map((style) => <option key={style} value={style}>{textes.styles[style]}</option>)}
                </select>
              </Reglage>
              <Reglage id="approche" libelle={textes.tactique.approcheDefensive}>
                <select id="approche" className="champ py-2.5 font-semibold" required value={courante.approche} onChange={(e) => regler({ approche: e.target.value as Approche })} data-test="choix-approche">
                  {APPROCHES.map((approche) => <option key={approche} value={approche}>{textes.approches[approche]}</option>)}
                </select>
              </Reglage>
            </div>
          </div>

          <section aria-labelledby="titre-apercu">
            <h3 id="titre-apercu" className="mb-1 text-sm text-texte">{textes.tactique.apercu}</h3>
            {terrain}
          </section>

          <div className="space-y-2 large:col-span-2">
            {message === null ? null : (
              <p className={`text-sm ${message.type === "ok" ? "text-accent" : "text-erreur"}`} role="alert" data-test="message-tactique">{message.texte}</p>
            )}
            <button type="button" className="bouton-principal" disabled={enCours || !migrationJouee || (!modifiee && courante.id !== null)} onClick={() => onSauver(false)} data-test="sauvegarder-tactique">
              {enCours ? textes.tactique.sauvegarde : textes.tactique.sauvegarder}
            </button>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="bouton-secondaire flex-1" onClick={() => { onAnnuler(); setEdition(false); }} data-test="retour-tactique">
                {modifiee ? textes.tactique.annuler : textes.tactique.retour}
              </button>
              {!courante.active && migrationJouee ? (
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

function Reglage({ id, libelle, children }: { id: string; libelle: string; children: React.ReactNode }) {
  return (
    <div className="px-3 py-2.5">
      <label htmlFor={id} className="etiquette">{libelle}</label>
      {children}
    </div>
  );
}
