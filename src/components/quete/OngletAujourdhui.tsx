import { randomUUID } from "node:crypto";

import { BedDouble, CircleCheckBig, Compass, Siren, Undo2 } from "@/components/Pictos";
import Link from "next/link";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate } from "@/lib/affichage";
import { variantesDuJour } from "@/lib/quete/affichage";
import { ajouterJours, etatQuete, jourDeSemaine, reposDejaPris } from "@/lib/quete/calculs";
import { REPOS_A_L_AVANCE } from "@/lib/quete/regles";
import type { DonneesQuete } from "@/lib/quete/types";
import { textes } from "@/textes/fr";

import type { ActionsQuete } from "./QueteVue";
import { QueteInteractive } from "./QueteInteractive";
import { FormulaireTests } from "./FormulaireTests";

const T = textes.quete;

/**
 * Onglet « Aujourd'hui » (D79) : la quête du jour à cocher et valider, la zone
 * de pénalité, le jour de repos. Au tout premier passage : le test d'entrée.
 */
export function OngletAujourdhui({
  donnees,
  aujourdhui,
  actions,
  base,
  cleCourses,
  repriseAcceptee,
}: {
  donnees: DonneesQuete;
  aujourdhui: string;
  actions: ActionsQuete;
  base: string;
  cleCourses: string;
  repriseAcceptee: boolean;
}) {
  if (donnees.profil === null) {
    return (
      <section className="panneau" data-test="premier-pas">
        <TitrePanneau icone={Compass}>{T.departTitre}</TitrePanneau>
        <p className="mt-1 text-sm text-texte/85">{T.departAide}</p>
        <p className="mt-2 text-xs text-secondaire">{T.departLecture}</p>
        <p className="mt-2 text-xs text-texte/80" data-test="depart-classement">
          {T.departClassement}
        </p>
        <FormulaireTests
          action={actions.commencer}
          identifiant={randomUUID()}
          libelle={T.departCalculer}
          dataTest="calculer-palier"
        />
        <form action={actions.commencer} className="mt-3">
          <input type="hidden" name="mode" value="sans-test" />
          <button
            type="submit"
            className="bouton-secondaire w-full"
            data-test="commencer-sans-test"
          >
            {T.departSansTest}
          </button>
        </form>
      </section>
    );
  }

  const etat = etatQuete(donnees, aujourdhui);
  const journee = etat.aujourdhui;

  if (journee?.statut === "validee") {
    const xp = etat.xpParJour.find((ligne) => ligne.jour === aujourdhui)?.xp ?? 0;
    return (
      <section className="panneau" data-test="quete-validee">
        <TitrePanneau icone={CircleCheckBig}>{T.queteValidee}</TitrePanneau>
        <p className="mt-2 flex items-baseline gap-2">
          <span
            className="font-titre text-4xl font-bold tracking-tight text-accent"
            data-test="xp-gagnee"
          >
            +{xp} {T.xp}
          </span>
          <span className="text-sm text-texte/80">{T.xpGagnee}</span>
        </p>
        <p className="mt-1 text-sm text-texte/85">{T.queteValideeAide}</p>
        <BoutonAnnuler id={journee.id} action={actions.annuler} />
      </section>
    );
  }

  if (journee?.statut === "repos") {
    return (
      <section className="panneau" data-test="repos-du-jour">
        <TitrePanneau icone={BedDouble}>{T.reposDeclare}</TitrePanneau>
        <p className="mt-1 text-sm text-texte/85">{T.reposDeclareAide}</p>
        <BoutonAnnuler id={journee.id} action={actions.annuler} />
      </section>
    );
  }

  const entree = {
    jour: aujourdhui,
    palier: etat.palier,
    rang: etat.rang,
    serie: etat.serie,
    penalite: etat.penalite,
    axeFaible: etat.axeFaible,
    repriseAcceptee,
    semaineAllegee: etat.semaineAllegee,
  };
  const variantes = variantesDuJour(entree);
  const dimanche = jourDeSemaine(aujourdhui) === 7;

  // Les jours où un repos peut encore être posé : aujourd'hui → J+7, un par semaine.
  const joursRepos = Array.from({ length: REPOS_A_L_AVANCE + 1 }, (_, index) =>
    ajouterJours(aujourdhui, index)
  ).filter(
    (jour) =>
      !reposDejaPris(donnees.journees, jour) &&
      !donnees.journees.some((existante) => existante.jour === jour)
  );

  return (
    <>
      {etat.penalite === null ? null : (
        <section className="message-attention mb-4" data-test="penalite">
          <p className="flex items-center gap-2 font-bold">
            <Siren className="size-4" aria-hidden="true" />
            {T.penaliteTitre}
          </p>
          <p className="mt-1">{T.penalites[etat.penalite]}</p>
          {etat.penalite === "reprise" ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link
                href={`${base}?onglet=aujourdhui&reprise=oui`}
                className="puce-filtre text-center text-xs"
                aria-current={repriseAcceptee ? "true" : undefined}
                data-test="reprise-accepter"
              >
                {T.repriseAccepter}
              </Link>
              <Link
                href={`${base}?onglet=aujourdhui`}
                className="puce-filtre text-center text-xs"
                aria-current={repriseAcceptee ? undefined : "true"}
                data-test="reprise-refuser"
              >
                {T.repriseRefuser}
              </Link>
            </div>
          ) : null}
        </section>
      )}

      {dimanche ? (
        <p className="message-succes mb-4" data-test="repos-conseille">
          {T.reposConseille}
        </p>
      ) : null}

      <QueteInteractive
        variantes={variantes}
        palier={etat.palier}
        serieApresValidation={etat.serie + 1}
        action={actions.valider}
        identifiant={randomUUID()}
        base={base}
        cleCourses={cleCourses}
        jour={aujourdhui}
      />

      <section className="panneau mt-4" data-test="poser-repos">
        <TitrePanneau icone={BedDouble}>{T.poserRepos}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.reposAide}</p>
        {joursRepos.length === 0 ? (
          <p className="mt-3 text-sm text-texte/85">{T.reposDejaPris}</p>
        ) : (
          <form action={actions.repos} className="mt-3 space-y-3">
            <input type="hidden" name="id" value={randomUUID()} />
            <label className="block">
              <span className="etiquette">{T.reposJour}</span>
              <select
                name="jour"
                className="champ mt-1"
                defaultValue={joursRepos[0]}
                data-test="jour-repos"
              >
                {joursRepos.map((jour) => (
                  <option key={jour} value={jour}>
                    {formaterDate(jour)}
                  </option>
                ))}
              </select>
            </label>
            <BoutonEnvoi
              libelle={T.poserRepos}
              libelleEnCours={T.poserReposEnCours}
              dataTest="valider-repos"
            />
          </form>
        )}

        {etat.reposPrevus.length === 0 ? null : (
          <div className="mt-4">
            <p className="text-xs font-semibold text-texte/80">{T.reposPrevus}</p>
            <ul className="mt-1 space-y-1">
              {etat.reposPrevus.map((jour) => {
                const prevu = donnees.journees.find((existante) => existante.jour === jour);
                return (
                  <li
                    key={jour}
                    className="verre flex items-center justify-between gap-3 px-3 py-2 text-sm"
                  >
                    <span data-test="repos-prevu">{formaterDate(jour)}</span>
                    {prevu === undefined ? null : (
                      <form action={actions.annuler}>
                        <input type="hidden" name="id" value={prevu.id} />
                        <button
                          type="submit"
                          className="text-xs text-texte/75 underline underline-offset-4"
                        >
                          {T.annuler}
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}

function BoutonAnnuler({ id, action }: { id: string; action: ActionsQuete["annuler"] }) {
  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="bouton-secondaire w-full" data-test="annuler-journee">
        <Undo2 className="size-4" aria-hidden="true" />
        {T.annuler}
      </button>
    </form>
  );
}
