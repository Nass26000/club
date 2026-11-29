"use client";

import { useState } from "react";

import type { JoueurEffectif } from "@/lib/effectif/depot";
import {
  basculerConsigne,
  CONSIGNES,
  CONSIGNES_PAR_STYLE,
  OBJECTIFS_ROLE,
  positionsTactiques,
  rolesPour,
  zonesActivite,
  type Tactique,
} from "@/lib/effectif/tactique";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { Portrait } from "../PortraitJoueur";

import { TerrainTactique } from "./TerrainTactique";

type CleRole = keyof typeof textes.rolesTactiques;

/**
 * L'onglet « Consignes » (capture « Rôles ») : les consignes d'équipe, qui
 * déplacent les joueurs, et le rôle de chaque case. Toucher un joueur le
 * sélectionne (cyan) et allume sa zone d'activité en vert ; ses réglages
 * s'affichent dans un panneau à côté — pas de pop-up.
 */
export function OngletConsignes({
  courante,
  setCourante,
  joueurParCase,
  modifiable,
  migrationJouee,
}: {
  courante: Tactique;
  setCourante: (suite: Tactique) => void;
  joueurParCase: ReadonlyMap<number, JoueurEffectif>;
  modifiable: boolean;
  migrationJouee: boolean;
}) {
  const [sous, setSous] = useState<"equipe" | "roles">("equipe");
  const [selection, setSelection] = useState<number | null>(null);
  const positions = positionsTactiques(courante);
  const zones = selection === null ? new Set<string>() : zonesActivite(selection, courante);
  const proposees = CONSIGNES_PAR_STYLE[courante.style];

  return (
    <div data-test="onglet-consignes">
      {!migrationJouee ? <p className="message-attention mb-3">{textes.tactique.migrationAJouer}</p> : null}
      <div className="mb-3 flex rounded-xl border border-secondaire/30 p-1">
        {(["equipe", "roles"] as const).map((valeur) => (
          <button
            key={valeur}
            type="button"
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold ${sous === valeur ? "bg-accent text-fond" : "text-secondaire"}`}
            onClick={() => setSous(valeur)}
            aria-pressed={sous === valeur}
            data-test={`sous-consignes-${valeur}`}
          >
            {valeur === "equipe" ? textes.tactique.sousEquipe : textes.tactique.sousRoles}
          </button>
        ))}
      </div>

      {sous === "equipe" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-accent/50 bg-fond/60 p-3" data-test="consignes-equipe">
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
      ) : (
        <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div>
            <p className="mb-2 text-xs text-secondaire">{textes.tactique.rolesAide}</p>
            <TerrainTactique
              positions={positions}
              joueurParCase={joueurParCase}
              roles={courante.roles}
              zones={zones}
              selection={selection}
              onChoisir={(emplacement) => setSelection((avant) => (avant === emplacement ? null : emplacement))}
              test="terrain-roles"
            />
          </div>
          <PanneauRole
            courante={courante}
            setCourante={setCourante}
            selection={selection}
            joueur={selection === null ? undefined : joueurParCase.get(selection)}
            poste={selection === null ? null : (positions[selection]?.poste ?? null)}
            modifiable={modifiable}
          />
        </div>
      )}
    </div>
  );
}

function PanneauRole({
  courante,
  setCourante,
  selection,
  joueur,
  poste,
  modifiable,
}: {
  courante: Tactique;
  setCourante: (suite: Tactique) => void;
  selection: number | null;
  joueur: JoueurEffectif | undefined;
  poste: (ReturnType<typeof positionsTactiques>)[number]["poste"] | null;
  modifiable: boolean;
}) {
  if (selection === null || poste === null) {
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
            <span className={`font-titre text-xl font-black italic ${note === null ? "text-secondaire" : "text-cyan"}`} aria-label={textes.tactique.noteGenerale}>
              {note === null ? textes.module.noteNonEvaluee : formaterNombre(note)}
            </span>
            <span className="text-secondaire">{poste}</span>
          </p>
          <p className="truncate font-bold uppercase text-texte" data-test="joueur-role">
            {joueur === undefined ? textes.tactique.sansJoueur : `${joueur.prenom} ${joueur.nom}`}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-texte/30 bg-fond/70 p-3 text-center">
        <p className="text-xs text-secondaire">{textes.tactique.role}</p>
        <div className="flex items-center justify-between">
          <button type="button" className="flex size-11 items-center justify-center text-accent disabled:opacity-30" disabled={!modifiable || possibles.length < 2} onClick={() => changer({ role: defiler(possibles, actuel.role, -1) })} aria-label={textes.tactique.rolePrecedent} data-test="role-precedent">◀</button>
          <p className="font-titre text-lg font-black uppercase italic text-texte" data-test="nom-role">{texteRole.nom}</p>
          <button type="button" className="flex size-11 items-center justify-center text-accent disabled:opacity-30" disabled={!modifiable || possibles.length < 2} onClick={() => changer({ role: defiler(possibles, actuel.role, 1) })} aria-label={textes.tactique.roleSuivant} data-test="role-suivant">▶</button>
        </div>
        <p className="text-sm text-texte/90">{texteRole.description}</p>
      </div>

      <div className="text-center">
        <p className="text-xs text-secondaire">{textes.tactique.objectif}</p>
        <div className="flex items-center justify-between">
          <button type="button" className="flex size-11 items-center justify-center text-accent disabled:opacity-30" disabled={!modifiable} onClick={() => changer({ objectif: defiler(OBJECTIFS_ROLE, actuel.objectif, -1) })} aria-label={textes.tactique.objectifPrecedent} data-test="objectif-precedent">◀</button>
          <p className="font-titre text-lg font-black uppercase italic text-texte" data-test="nom-objectif">{textes.objectifsRole[actuel.objectif].nom}</p>
          <button type="button" className="flex size-11 items-center justify-center text-accent disabled:opacity-30" disabled={!modifiable} onClick={() => changer({ objectif: defiler(OBJECTIFS_ROLE, actuel.objectif, 1) })} aria-label={textes.tactique.objectifSuivant} data-test="objectif-suivant">▶</button>
        </div>
        <p className="text-sm text-texte/90">{textes.objectifsRole[actuel.objectif].description}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <ul className="space-y-1" aria-label={textes.tactique.forces}>
          {texteRole.forces.map((force) => (
            <li key={force} className="flex items-start gap-1 text-texte"><span className="text-accent" aria-hidden>✓</span>{force}</li>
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
