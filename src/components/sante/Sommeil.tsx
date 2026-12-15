"use client";

import { Moon } from "@/components/Pictos";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDateCourte } from "@/lib/affichage";
import { formaterDuree, historiqueSommeil } from "@/lib/sante/calculs";
import type { Resultat, SuiviSante } from "@/lib/sante/telephone";
import { ajouterJours } from "@/lib/quete/jours";
import { FENETRE_SANTE } from "@/lib/sante/types";
import { textes } from "@/textes/fr";

const T = textes.sante.sommeil;

function libelleJour(jour: string, aujourdhui: string): string {
  if (jour === aujourdhui) return textes.sante.nutrition.aujourdhuiOption;
  if (jour === ajouterJours(aujourdhui, -1)) return textes.sante.nutrition.hierOption;
  return formaterDateCourte(jour);
}

/**
 * Le sommeil (D122) : l'heure du coucher et du lever, notées à la main (une
 * page web ne lit ni l'app Santé ni la montre). La durée se calcule à
 * l'affichage ; une nuit qui passe minuit compte juste.
 */
export function Sommeil({
  suivi,
  aujourdhui,
  faire,
  message,
  enregistrer,
}: {
  suivi: SuiviSante;
  aujourdhui: string;
  faire: (operation: (suivi: SuiviSante) => Resultat) => void;
  message: React.ReactNode;
  enregistrer: (suivi: SuiviSante, formulaire: FormData) => Resultat;
}) {
  const semaine = historiqueSommeil(suivi.nuits, aujourdhui);
  const derniere = semaine.find((ligne) => ligne.minutes !== null) ?? null;
  const jours = Array.from({ length: FENETRE_SANTE.nuit + 1 }, (_, recul) => ajouterJours(aujourdhui, -recul));

  return (
    <section className="panneau" data-test="sommeil">
      <TitrePanneau icone={Moon}>{T.titre}</TitrePanneau>
      {message}

      <div className="verre mt-3 flex items-baseline justify-between gap-3 p-3" data-test="derniere-nuit">
        <span className="text-sm text-texte/85">
          {T.derniereNuit}
          <KpiInfo id="sante.sommeil" />
        </span>
        {derniere === null || derniere.minutes === null || derniere.nuit === null ? (
          <span className="text-xs text-secondaire">{T.aucuneNuit}</span>
        ) : (
          <span className="text-right">
            <span className="font-titre text-2xl font-bold tracking-tight text-texte tabular-nums" data-test="duree-nuit">
              {formaterDuree(derniere.minutes)}
            </span>
            <span className="block text-[0.7rem] text-secondaire">
              {libelleJour(derniere.jour, aujourdhui)} · {T.horaires(derniere.nuit.coucher, derniere.nuit.lever)}
            </span>
          </span>
        )}
      </div>

      <h3 className="mt-4 text-sm font-bold text-texte">{T.saisir}</h3>
      <form
        key={`nuits-${suivi.nuits.length}`}
        action={(formulaire) => faire((actuel) => enregistrer(actuel, formulaire))}
        className="mt-2 space-y-3"
        data-test="formulaire-nuit"
      >
        <div>
          <label className="etiquette" htmlFor="jour-nuit">
            {T.nuitDu}
          </label>
          <select id="jour-nuit" name="jour" className="champ" defaultValue={aujourdhui} data-test="jour-nuit">
            {jours.map((jour) => (
              <option key={jour} value={jour}>
                {libelleJour(jour, aujourdhui)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="etiquette" htmlFor="coucher">
              {T.coucher}
            </label>
            <input id="coucher" name="coucher" type="time" required className="champ" data-test="heure-coucher" />
          </div>
          <div>
            <label className="etiquette" htmlFor="lever">
              {T.lever}
            </label>
            <input id="lever" name="lever" type="time" required className="champ" data-test="heure-lever" />
          </div>
        </div>
        <p className="text-[0.7rem] text-secondaire">{T.aide}</p>
        <BoutonEnvoi libelle={T.enregistrer} dataTest="enregistrer-nuit" secondaire />
      </form>

      <h3 className="mt-5 text-sm font-bold text-texte">{T.semaine}</h3>
      <ol className="mt-2 space-y-1.5" data-test="sommeil-semaine">
        {semaine.map((ligne) => (
          <li key={ligne.jour} className="flex items-baseline justify-between gap-3 text-xs" data-test="nuit">
            <span className="text-texte/85">{libelleJour(ligne.jour, aujourdhui)}</span>
            {ligne.nuit === null || ligne.minutes === null ? (
              <span className="text-secondaire">{textes.sante.nonSaisi}</span>
            ) : (
              <span className="text-right tabular-nums">
                <span className="font-semibold text-texte">{formaterDuree(ligne.minutes)}</span>{" "}
                <span className="text-secondaire">{T.horaires(ligne.nuit.coucher, ligne.nuit.lever)}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
