"use client";

import { useRef } from "react";

import { CHAMPIONNATS } from "@/lib/football/competitions";
import { choisirEquipeAction } from "@/lib/football/actions";
import type { EquipeConnue } from "@/lib/football/equipe";
import { textes } from "@/textes/fr";

const T = textes.football;

/**
 * Le menu « Ton équipe » (D94) : les équipes des 5 championnats, rangées par
 * championnat et dans l'ordre du classement. Le choix part dès qu'il change ;
 * le bouton « Choisir » reste pour le clavier et sans JavaScript.
 */
export function ChoixEquipe({
  equipes,
  choix,
}: {
  equipes: readonly EquipeConnue[];
  choix: number | null;
}) {
  const formulaire = useRef<HTMLFormElement>(null);
  return (
    <form ref={formulaire} action={choisirEquipeAction} className="flex items-end gap-2">
      <label className="min-w-0 flex-1">
        <span className="mb-1 block text-xs text-secondaire">{T.menuEquipe}</span>
        <select
          name="equipe"
          className="champ"
          defaultValue={choix === null ? "" : String(choix)}
          onChange={() => formulaire.current?.requestSubmit()}
          data-test="menu-equipe"
        >
          <option value="">{T.aucuneEquipe}</option>
          {CHAMPIONNATS.map((code) => (
            <optgroup key={code} label={T.competitions[code]}>
              {equipes
                .filter((e) => e.championnat === code)
                .map((e) => (
                  <option key={e.id} value={String(e.id)}>
                    {e.nom}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <button type="submit" className="bouton-secondaire shrink-0" data-test="choisir-equipe">
        {T.choisir}
      </button>
    </form>
  );
}
