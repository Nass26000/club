"use client";

import type { JoueurEffectif } from "@/lib/effectif/depot";
import {
  basculerConsigne,
  CONSIGNES,
  CONSIGNES_PAR_STYLE,
  OBJECTIFS_ROLE,
  positionsTactiques,
  rolesPour,
  type Tactique,
} from "@/lib/effectif/tactique";
import { formaterNombre } from "@/lib/metier";
import { Check, ChevronLeft, ChevronRight } from "@/components/Pictos";
import { textes } from "@/textes/fr";

import { KpiInfo } from "../KpiInfo";
import { Portrait } from "../PortraitJoueur";

import { TerrainTactique } from "./TerrainTactique";

type CleRole = keyof typeof textes.rolesTactiques;

/**
 * L'onglet « Consignes » : les consignes d'équipe, qui déplacent les joueurs,
 * avec l'aperçu du terrain. Le rôle de chaque case se règle dans l'onglet
 * Tactique (le sous-onglet « Rôles » d'ici a été retiré le 5 déc. 2026).
 */
export function OngletConsignes({
  courante,
  setCourante,
  joueurParCase,
  modifiable,
}: {
  courante: Tactique;
  setCourante: (suite: Tactique) => void;
  joueurParCase: ReadonlyMap<number, JoueurEffectif>;
  modifiable: boolean;
}) {
  const positions = positionsTactiques(courante);
  const proposees = CONSIGNES_PAR_STYLE[courante.style];

  // Plus de sous-onglet « Rôles » (Nassim, 5 déc. : « il ne sert à rien ») :
  // les rôles se règlent dans l'onglet Tactique, sous l'aperçu du dispositif.
  return (
    <div data-test="onglet-consignes">
      <div className="grid gap-4 large:grid-cols-2">
        <section className="panneau p-3" data-test="consignes-equipe">
          <h2 className="text-base text-texte">{textes.tactique.sousEquipe}</h2>
          <p className="mt-1 text-xs text-secondaire">
            {textes.styles[courante.style]} · {textes.tactique.consignesAide}
          </p>
          <ul className="mt-3 divide-y divide-secondaire/15">
            {CONSIGNES.map((consigne) => {
              const proposee = proposees.includes(consigne);
              const cochee = courante.consignes.includes(consigne);
              return (
                <li key={consigne}>
                  <label className={`flex min-h-12 items-center gap-3 py-2 ${proposee ? "" : "opacity-40"}`}>
                    <input
                      type="checkbox"
                      role="switch"
                      className="interrupteur"
                      checked={cochee}
                      disabled={!modifiable || !proposee}
                      onChange={() =>
                        setCourante({
                          ...courante,
                          preselection: null,
                          consignes: basculerConsigne(courante.consignes, consigne, courante.style),
                        })
                      }
                      data-test={`consigne-${consigne}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-texte">{textes.consignes[consigne].nom}</span>
                      <span className="block text-xs text-secondaire">
                        {proposee ? textes.consignes[consigne].description : textes.tactique.consigneIndisponible}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
        <div>
          <h3 className="mb-2 text-sm text-secondaire">{textes.tactique.apercu}</h3>
          <TerrainTactique positions={positions} joueurParCase={joueurParCase} roles={courante.roles} zones={null} selection={null} compact test="terrain-consignes" />
        </div>
      </div>
    </div>
  );
}

export function PanneauRole({
  courante,
  setCourante,
  selection,
  joueur,
  poste,
  modifiable,
}: {
  courante: Tactique;
  setCourante: (suite: Tactique) => void;
  selection: number;
  joueur: JoueurEffectif | undefined;
  poste: (ReturnType<typeof positionsTactiques>)[number]["poste"] | null;
  modifiable: boolean;
}) {
  if (poste === null) {
    return (
      <p className="panneau self-start text-sm text-secondaire" data-test="panneau-role-vide">
        {textes.tactique.choisirJoueur}
      </p>
    );
  }
  const actuel = courante.roles[String(selection)] ?? { role: rolesPour(poste)[0] ?? "gardien", objectif: "equilibre" as const };
  const possibles = rolesPour(poste);
  const texteRole = textes.rolesTactiques[actuel.role as CleRole];
  const note = joueur?.notes.generale?.note ?? null;

  function changer(suite: Partial<typeof actuel>) {
    setCourante({
      ...courante,
      roles: { ...courante.roles, [String(selection)]: { ...actuel, ...suite } },
    });
  }
  function defiler<T>(liste: readonly T[], valeur: T, sens: 1 | -1): T {
    const index = liste.indexOf(valeur);
    return liste[(index + sens + liste.length) % liste.length]!;
  }

  return (
    <section className="space-y-3 self-start" data-test="panneau-role" aria-live="polite">
      <div className="flex items-center gap-3">
        {joueur === undefined ? null : (
          <Portrait joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: null, nationalite: joueur.nationalite, photo: joueur.photo }} taille="moyen" />
        )}
        <div className="min-w-0">
          <p className="flex items-baseline gap-2 text-sm">
            <span className={`font-titre text-xl font-bold tracking-tight ${note === null ? "text-secondaire" : "text-cyan"}`} aria-label={textes.tactique.noteGenerale}>
              {note === null ? textes.module.noteNonEvaluee : formaterNombre(note)}
            </span>
            <KpiInfo id="effectif.noteGenerale" className="-ml-1.5 self-center" />
            <span className="text-secondaire">{poste}</span>
          </p>
          <p
            className={joueur === undefined ? "text-sm text-secondaire" : "truncate font-bold uppercase text-texte"}
            data-test="joueur-role"
          >
            {joueur === undefined ? textes.tactique.sansJoueur : `${joueur.prenom} ${joueur.nom}`}
          </p>
        </div>
      </div>

      <div className="verre p-3 text-center">
        <p className="text-xs text-secondaire">{textes.tactique.role}</p>
        <div className="flex items-center justify-between">
          <button type="button" className="bouton-fleche" disabled={!modifiable || possibles.length < 2} onClick={() => changer({ role: defiler(possibles, actuel.role, -1) })} aria-label={textes.tactique.rolePrecedent} data-test="role-precedent"><ChevronLeft className="size-5" weight="fill" aria-hidden="true" /></button>
          <p className="font-titre text-lg font-bold tracking-tight text-texte" data-test="nom-role">{texteRole.nom}</p>
          <button type="button" className="bouton-fleche" disabled={!modifiable || possibles.length < 2} onClick={() => changer({ role: defiler(possibles, actuel.role, 1) })} aria-label={textes.tactique.roleSuivant} data-test="role-suivant"><ChevronRight className="size-5" weight="fill" aria-hidden="true" /></button>
        </div>
        <p className="text-sm text-texte/90">{texteRole.description}</p>
      </div>

      <div className="verre p-3 text-center">
        <p className="text-xs text-secondaire">{textes.tactique.objectif}</p>
        <div className="flex items-center justify-between">
          <button type="button" className="bouton-fleche" disabled={!modifiable} onClick={() => changer({ objectif: defiler(OBJECTIFS_ROLE, actuel.objectif, -1) })} aria-label={textes.tactique.objectifPrecedent} data-test="objectif-precedent"><ChevronLeft className="size-5" weight="fill" aria-hidden="true" /></button>
          <p className="font-titre text-lg font-bold tracking-tight text-texte" data-test="nom-objectif">{textes.objectifsRole[actuel.objectif].nom}</p>
          <button type="button" className="bouton-fleche" disabled={!modifiable} onClick={() => changer({ objectif: defiler(OBJECTIFS_ROLE, actuel.objectif, 1) })} aria-label={textes.tactique.objectifSuivant} data-test="objectif-suivant"><ChevronRight className="size-5" weight="fill" aria-hidden="true" /></button>
        </div>
        <p className="text-sm text-texte/90">{textes.objectifsRole[actuel.objectif].description}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <ul className="space-y-1" aria-label={textes.tactique.forces}>
          {texteRole.forces.map((force) => (
            <li key={force} className="flex items-start gap-1 text-texte"><Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />{force}</li>
          ))}
        </ul>
        <ul className="space-y-1" aria-label={textes.tactique.attention}>
          {texteRole.attention.map((point) => (
            <li key={point} className="flex items-start gap-1 text-texte"><span className="font-bold text-incertain" aria-hidden>!</span>{point}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
