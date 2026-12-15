"use client";

import { Droplet, Undo2 } from "@/components/Pictos";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDateCourte } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { derniereEauDuJour, historiqueEau, totalEauDuJour } from "@/lib/sante/calculs";
import type { Resultat, SuiviSante } from "@/lib/sante/telephone";
import { AJOUTS_EAU } from "@/lib/sante/types";
import { textes } from "@/textes/fr";

const T = textes.sante.eau;

/** « 1,75 » : les litres à la française, deux chiffres au plus après la virgule. */
export function litres(valeur: number): string {
  return formaterNombre(valeur, Number.isInteger(valeur * 10) ? (Number.isInteger(valeur) ? 0 : 1) : 2);
}

/**
 * L'eau du jour (D122) : deux boutons (+ 0,25 L, + 0,5 L), le total face à
 * l'objectif que le joueur choisit, et les 7 derniers jours.
 */
export function Eau({
  suivi,
  aujourdhui,
  faire,
  message,
  ajouter,
  retirer,
  objectif,
}: {
  suivi: SuiviSante;
  aujourdhui: string;
  faire: (operation: (suivi: SuiviSante) => Resultat) => void;
  message: React.ReactNode;
  ajouter: (suivi: SuiviSante, litres: number) => Resultat;
  retirer: (suivi: SuiviSante) => Resultat;
  objectif: (suivi: SuiviSante, formulaire: FormData) => Resultat;
}) {
  const cible = suivi.profil?.objectifEauL ?? 2;
  const bu = totalEauDuJour(suivi.eau, aujourdhui);
  const part = Math.min(1, bu / cible);
  const semaine = historiqueEau(suivi.eau, aujourdhui);
  const peutRetirer = derniereEauDuJour(suivi.eau, aujourdhui) !== null;

  return (
    <section className="panneau" data-test="eau">
      <TitrePanneau icone={Droplet}>{T.titre}</TitrePanneau>
      {message}

      <div className="verre mt-3 p-3" data-test="eau-du-jour">
        <p className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-texte/85">
            {T.aujourdhui}
            <KpiInfo id="sante.eau" />
          </span>
          <span className="font-titre text-2xl font-bold tracking-tight text-texte tabular-nums" data-test="litres-du-jour">
            {T.surObjectif(litres(bu), litres(cible))}
          </span>
        </p>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-texte/10"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={cible}
          aria-valuenow={bu}
          aria-label={T.surObjectif(litres(bu), litres(cible))}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(part * 100)}%` }} />
        </div>
        {bu >= cible ? (
          <p className="mt-2 text-xs text-accent" data-test="objectif-atteint">
            {T.objectifAtteint}
          </p>
        ) : null}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {AJOUTS_EAU.map((quantite) => (
          <button
            key={quantite}
            type="button"
            className="bouton-secondaire"
            onClick={() => faire((actuel) => ajouter(actuel, quantite))}
            aria-label={T.ajouterAide(litres(quantite))}
            data-test={`ajouter-eau-${quantite * 100}`}
          >
            <Droplet className="size-4" aria-hidden="true" />
            {T.ajouter(litres(quantite))}
          </button>
        ))}
      </div>
      {peutRetirer ? (
        <button
          type="button"
          className="mt-2 flex w-full items-center justify-center gap-1.5 py-2 text-xs text-texte/70 underline underline-offset-4"
          onClick={() => faire(retirer)}
          data-test="retirer-eau"
        >
          <Undo2 className="size-3.5" aria-hidden="true" />
          {T.retirer}
        </button>
      ) : null}

      <h3 className="mt-4 text-sm font-bold text-texte">{T.semaine}</h3>
      <ol className="mt-2 grid grid-cols-7 gap-1.5" data-test="eau-semaine">
        {[...semaine].reverse().map((journee) => (
          <li key={journee.jour} className="flex flex-col items-center gap-1" data-test="eau-jour">
            <span className="flex h-16 w-full items-end overflow-hidden rounded-md bg-texte/10">
              <span
                className="w-full rounded-md bg-accent/80"
                style={{ height: `${Math.round(Math.min(1, journee.litres / cible) * 100)}%` }}
              />
            </span>
            <span className="text-[0.625rem] text-secondaire tabular-nums">{litres(journee.litres)}</span>
            <span className="text-[0.625rem] text-secondaire">{formaterDateCourte(journee.jour)}</span>
          </li>
        ))}
      </ol>

      <details className="mt-3">
        <summary className="-my-3 cursor-pointer py-3 text-xs text-texte/80 underline underline-offset-4" data-test="changer-objectif-eau">
          {T.objectif(litres(cible))}
        </summary>
        <form action={(formulaire) => faire((actuel) => objectif(actuel, formulaire))} className="mt-2 space-y-2">
          <label className="etiquette" htmlFor="objectif-eau">
            {T.objectifChamp}
          </label>
          <input
            id="objectif-eau"
            name="objectif"
            inputMode="decimal"
            pattern="[0-9]+([,.][0-9]{1,2})?"
            defaultValue={String(cible).replace(".", ",")}
            required
            className="champ"
            data-test="objectif-eau"
          />
          <p className="text-[0.7rem] text-secondaire">{T.objectifAide}</p>
          <BoutonEnvoi libelle={T.enregistrerObjectif} dataTest="enregistrer-objectif-eau" secondaire />
        </form>
      </details>
    </section>
  );
}
