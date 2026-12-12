"use client";

import { Check, CircleCheckBig, ListChecks, Swords, Trophy } from "@/components/Pictos";
import { useMemo, useState } from "react";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { TitrePanneau } from "@/components/TitrePanneau";
import type { QueteAffichee } from "@/lib/quete/affichage";
import { XP_DEFIS } from "@/lib/quete/regles";
import { DEFIS_BONUS, type DefiBonus } from "@/lib/quete/types";
import { calculerXp } from "@/lib/quete/xp";
import { textes } from "@/textes/fr";

const T = textes.quete;

type Reponses = { sommeil: boolean; jambes: boolean; douleur: boolean; temps: boolean };
const QUESTIONS = ["sommeil", "jambes", "douleur", "temps"] as const;

/** Pour chaque question, la réponse qui allège la quête. */
const REPONSE_QUI_ALLEGE: Reponses = { sommeil: false, jambes: false, douleur: true, temps: false };

/**
 * La quête du jour, à cocher (D79). Tout se passe dans le téléphone : cocher,
 * répondre à la checklist, choisir un défi n'attend jamais le réseau. Seule la
 * validation part au serveur, avec les numéros cochés.
 *
 * Les réponses à la checklist ne sont JAMAIS envoyées : elles choisissent une
 * des variantes que le serveur a préparées, et rien d'autre (pas de donnée de santé).
 */
export function QueteInteractive({
  variantes,
  palier,
  serieApresValidation,
  action,
  identifiant,
}: {
  variantes: Record<string, QueteAffichee>;
  /** Pour annoncer l'XP avant de valider, avec la même formule que le serveur. */
  palier: number;
  serieApresValidation: number;
  action: (formulaire: FormData) => Promise<void>;
  /** Créé par le téléphone (TRD §5) : un second envoi ne crée pas une seconde journée. */
  identifiant: string;
}) {
  const [reponses, setReponses] = useState<Reponses>({
    sommeil: true,
    jambes: true,
    douleur: false,
    temps: true,
  });
  const [faits, setFaits] = useState<ReadonlySet<number>>(new Set());
  const [defis, setDefis] = useState<ReadonlySet<DefiBonus>>(new Set());

  const cle = `${reponses.sommeil ? "0" : "1"}${reponses.jambes ? "0" : "1"}${reponses.temps ? "0" : "1"}`;
  const quete = variantes[cle] ?? variantes["000"];
  const lignes = useMemo(() => quete?.blocs.flatMap((bloc) => bloc.lignes) ?? [], [quete]);
  const tousFaits = lignes.length > 0 && lignes.every((ligne) => faits.has(ligne.numero));
  const xp = calculerXp(
    lignes.reduce((total, ligne) => total + ligne.xp, 0),
    palier,
    serieApresValidation,
    [...defis]
  );

  if (quete === undefined) return null;

  function basculer(numero: number) {
    setFaits((avant) => {
      const apres = new Set(avant);
      if (apres.has(numero)) apres.delete(numero);
      else apres.add(numero);
      return apres;
    });
  }

  function basculerDefi(defi: DefiBonus) {
    setDefis((avant) => {
      const apres = new Set(avant);
      if (apres.has(defi)) apres.delete(defi);
      else apres.add(defi);
      return apres;
    });
  }

  return (
    <>
      <section className="panneau" data-test="checklist">
        <TitrePanneau icone={ListChecks}>{T.checklistTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.checklistAide}</p>
        <ul className="mt-3 space-y-2">
          {QUESTIONS.map((question) => {
            const allege = reponses[question] === REPONSE_QUI_ALLEGE[question];
            return (
              <li key={question} className="verre p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-texte">{T.checklist[question]}</span>
                  <span className="segments grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-texte/20 p-1">
                    {[true, false].map((valeur) => (
                      <button
                        key={String(valeur)}
                        type="button"
                        className="bouton-reglage min-h-9 px-3 text-xs"
                        aria-pressed={reponses[question] === valeur}
                        data-test={`checklist-${question}-${valeur ? "oui" : "non"}`}
                        onClick={() => setReponses((avant) => ({ ...avant, [question]: valeur }))}
                      >
                        {valeur ? T.oui : T.non}
                      </button>
                    ))}
                  </span>
                </div>
                {allege ? (
                  <p className="mt-2 text-xs text-incertain" data-test={`allegement-${question}`}>
                    {T.checklistSi[question]}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[0.7rem] text-secondaire">{T.checklistPrive}</p>
      </section>

      <form action={action} className="mt-4 space-y-4" data-test="formulaire-quete">
        <input type="hidden" name="id" value={identifiant} />
        <section className="panneau" data-test="quete-du-jour">
          <TitrePanneau icone={Swords}>{T.queteDuJour}</TitrePanneau>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-texte/85">
            <span data-test="dominante">{quete.dominante}</span>
            <span className="pastille-verte text-xs" data-test="duree-quete">
              {quete.duree}
            </span>
          </p>
          {quete.semaineAllegee ? (
            <p className="mt-2 text-xs text-cyan" data-test="semaine-allegee">
              {T.semaineAllegee}
            </p>
          ) : null}
          {quete.reprise ? (
            <p className="mt-2 text-xs text-incertain" data-test="reprise-active">
              {T.repriseActive}
            </p>
          ) : null}
          <p className="mt-1 text-xs text-secondaire">{T.toutCocher}</p>

          <ol className="mt-3 space-y-3">
            {quete.blocs.map((bloc, index) => (
              <li key={bloc.cle} data-test={`bloc-${bloc.cle}`}>
                <p className="text-xs font-bold tracking-wide text-accent uppercase">
                  {index + 1} · {bloc.titre}
                </p>
                <ul className="mt-1.5 space-y-1.5">
                  {bloc.lignes.map((ligne) => {
                    const fait = faits.has(ligne.numero);
                    return (
                      <li key={ligne.numero}>
                        <label
                          className={`verre flex cursor-pointer items-center gap-3 p-2.5 ${fait ? "border-accent/70" : ""}`}
                          data-test="ligne-quete"
                        >
                          <input
                            type="checkbox"
                            name="exercice"
                            value={ligne.numero}
                            checked={fait}
                            onChange={() => basculer(ligne.numero)}
                            className="size-5 shrink-0 accent-accent"
                            aria-label={`${T.coche} : ${ligne.nom}`}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold text-texte">
                              <span className="text-secondaire">{ligne.numero}</span> {ligne.nom}
                            </span>
                            <span className="block text-xs text-texte/75">{ligne.series}</span>
                          </span>
                          <span className="shrink-0 text-right text-sm font-bold text-accent tabular-nums">
                            {ligne.volume}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section className="panneau" data-test="defis-bonus">
          <TitrePanneau icone={Trophy}>{T.defisTitre}</TitrePanneau>
          <p className="mt-1 text-xs text-secondaire">{T.defisAide}</p>
          <ul className="mt-3 space-y-2">
            {DEFIS_BONUS.map((defi) => (
              <li key={defi}>
                <label className="verre flex cursor-pointer items-start gap-3 p-2.5">
                  <input
                    type="checkbox"
                    name="defi"
                    value={defi}
                    checked={defis.has(defi)}
                    onChange={() => basculerDefi(defi)}
                    className="mt-0.5 size-5 shrink-0 accent-accent"
                    data-test={`defi-${defi}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-texte">{T.defis[defi].titre}</span>
                    <span className="block text-xs text-texte/75">{T.defis[defi].detail}</span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-accent">
                    +{XP_DEFIS[defi]} {T.xp}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <div className="panneau">
          <p className="flex items-baseline gap-2">
            <span className="shrink-0 font-titre text-3xl font-black whitespace-nowrap italic text-accent" data-test="xp-a-gagner">
              {xp} {T.xp}
            </span>
            <span className="text-xs text-texte/80">{T.xpAGagner}</span>
          </p>
          <div className="mt-3">
            {tousFaits ? (
              <BoutonEnvoi libelle={T.valider} libelleEnCours={T.validerEnCours} dataTest="valider-quete" />
            ) : (
              <button type="button" className="bouton-principal" disabled data-test="valider-quete">
                <Check className="size-4" aria-hidden="true" />
                {T.validerIncomplet}
              </button>
            )}
          </div>
          {tousFaits ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-accent">
              <CircleCheckBig className="size-4" aria-hidden="true" />
              {T.toutCocher}
            </p>
          ) : null}
        </div>
      </form>
    </>
  );
}
