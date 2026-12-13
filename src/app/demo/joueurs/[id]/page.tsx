import { FilAriane } from "@/components/EnTeteModule";
import { Activity, Timer } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BandeauDemo } from "@/components/BandeauDemo";
import { KpiInfo } from "@/components/KpiInfo";
import {
  dateDuJour,
  lireJoueur,
  listerEquipes,
  type ResultatProtocole,
} from "@/lib/donnees/depot";
import { PIEDS, POSTES } from "@/lib/donnees/types";
import {
  ageEnAnnees,
  formaterDate,
  libellePied,
  libellePostes,
} from "@/lib/affichage";
import { formaterMesure, formaterNombre } from "@/lib/metier";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

import { enregistrerJoueur } from "./actions";
import { TitrePanneau } from "@/components/TitrePanneau";

export const metadata: Metadata = { title: textes.meta.titreFiche };
// L\'interrupteur se lit à chaque visite, pas une fois à la construction.
export const dynamic = "force-dynamic";

type Parametres = { modifier?: string; enregistre?: string };

/** Les ⓘ (D106) à poser sur une ligne : une fois par écran, sur la première qui montre la notion. */
type InfosLigne = { erreurType: boolean; rang: boolean; lecture: boolean };

/** Un résultat jamais mesuré reste « non évalué », en gris. Jamais de note inventée. */
function LigneResultat({ resultat, infos }: { resultat: ResultatProtocole; infos: InfosLigne }) {
  const { protocole, derniere, precedente, progression, rang, total, exAequo } = resultat;

  return (
    <li className="border-t border-secondaire/20 pt-4 first:border-t-0 first:pt-0">
      <p className="text-xs text-secondaire">
        {protocole.dimension} · {protocole.nom}
      </p>

      {derniere === null ? (
        <p className="mt-1 text-lg text-secondaire" data-test="non-evalue">
          {textes.mesure.nonEvalue}
        </p>
      ) : (
        <>
          <p className="mesure mt-1" data-test="mesure">
            {formaterMesure(
              derniere.valeur,
              protocole.unite,
              protocole.erreurType,
              protocole.decimales
            )}
            {infos.erreurType ? <KpiInfo id="evaluation.erreurType" /> : null}
          </p>
          <p className="mt-1 text-xs text-secondaire">
            {derniere.journeeLibelle} · {formaterDate(derniere.journeeDate)}
          </p>

          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {rang !== null && total !== null ? (
              <span data-test="rang">
                {textes.fiche.rang}
                {infos.rang ? <KpiInfo id="evaluation.rang" /> : null}{" "}
                {formaterNombre(rang)} {textes.fiche.sur}{" "}
                {formaterNombre(total)}
                {exAequo ? ` (${textes.fiche.exAequo})` : ""}
              </span>
            ) : null}

            {progression !== null && precedente !== null ? (
              <span
                data-test="evolution"
                className={
                  progression === "progres"
                    ? "text-accent"
                    : progression === "recul"
                      ? "text-erreur"
                      : "text-incertain"
                }
                title={progression === "incertain" ? textes.fiche.incertainAide : undefined}
              >
                {progression === "progres"
                  ? textes.fiche.progres
                  : progression === "recul"
                    ? textes.fiche.recul
                    : textes.fiche.incertain}
                {infos.lecture ? <KpiInfo id="evaluation.lecture" /> : null}
                {" · "}
                {textes.fiche.avant}{" "}
                {formaterMesure(
                  precedente.valeur,
                  protocole.unite,
                  undefined,
                  protocole.decimales
                )}
              </span>
            ) : null}
          </div>
        </>
      )}
    </li>
  );
}

/** E07 — fiche joueur. */
export default async function PageFicheJoueur({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Parametres>;
}) {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  const { id } = await params;
  const parametres = await searchParams;
  const fiche = await lireJoueur(id);
  if (fiche === null) notFound();

  const equipes = await listerEquipes();
  const aujourdhui = await dateDuJour();
  const { joueur, equipe, resultats, jeu } = fiche;
  const enModification = parametres.modifier === "1";
  const aucunResultat = resultats.every((resultat) => resultat.derniere === null);
  // Un ⓘ par notion sur l'écran (D106) : sur le premier test qui la montre.
  const premiereMesure = resultats.findIndex((r) => r.derniere !== null);
  const premierRang = resultats.findIndex(
    (r) => r.derniere !== null && r.rang !== null && r.total !== null
  );
  const premiereLecture = resultats.findIndex(
    (r) => r.derniere !== null && r.progression !== null && r.precedente !== null
  );

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="entete-module">
        <FilAriane
          retour={{ libelle: textes.fiche.retourEffectif, href: "/demo/effectif" }}
          ici={`${joueur.prenom} ${joueur.nom}`}
        />
        <h1 className="titre-ecran" data-test="nom-joueur">
          {joueur.prenom} {joueur.nom}
        </h1>
        <p className="sous-titre">
          {equipe.nom} · {textes.fiche.numero} {formaterNombre(joueur.numero)}
        </p>
      </header>

      <BandeauDemo />

      {parametres.enregistre === "1" ? (
        <p className="message-succes mb-4" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      {enModification ? (
        <form
          action={enregistrerJoueur}
          className="panneau mb-4 space-y-4"
          data-test="formulaire-joueur"
        >
          <input type="hidden" name="joueurId" value={joueur.id} />

          <div>
            <label className="etiquette" htmlFor="prenom">
              {textes.fiche.prenom}
            </label>
            <input id="prenom" name="prenom" className="champ" defaultValue={joueur.prenom} />
          </div>

          <div>
            <label className="etiquette" htmlFor="nom">
              {textes.fiche.nomDeFamille}
            </label>
            <input id="nom" name="nom" className="champ" defaultValue={joueur.nom} />
          </div>

          <div>
            <label className="etiquette" htmlFor="numero">
              {textes.fiche.numero}
            </label>
            <input
              id="numero"
              name="numero"
              type="number"
              min="1"
              max="99"
              className="champ"
              defaultValue={joueur.numero}
            />
          </div>

          <div>
            <label className="etiquette" htmlFor="dateNaissance">
              {textes.fiche.neLe}
            </label>
            <input
              id="dateNaissance"
              name="dateNaissance"
              type="date"
              className="champ"
              defaultValue={joueur.dateNaissance}
            />
          </div>

          <div>
            <label className="etiquette" htmlFor="equipeId">
              {textes.fiche.equipe}
            </label>
            <select
              id="equipeId"
              name="equipeId"
              className="champ"
              defaultValue={joueur.equipeId}
            >
              {equipes.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.nom}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="etiquette" htmlFor="piedFort">
              {textes.fiche.piedFort}
            </label>
            <select
              id="piedFort"
              name="piedFort"
              className="champ"
              defaultValue={joueur.piedFort}
            >
              {PIEDS.map((pied) => (
                <option key={pied} value={pied}>
                  {textes.pieds[pied]}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="etiquette">{textes.fiche.postes}</legend>
            <div className="space-y-2">
              {POSTES.map((poste) => (
                <label key={poste} className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name="postes"
                    value={poste}
                    defaultChecked={joueur.postes.includes(poste)}
                    className="size-5"
                  />
                  {textes.postes[poste]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex gap-3">
            <button type="submit" className="bouton-principal" data-test="enregistrer">
              {textes.fiche.enregistrer}
            </button>
            <Link href={`/demo/joueurs/${joueur.id}`} className="bouton-secondaire">
              {textes.fiche.annuler}
            </Link>
          </div>
        </form>
      ) : (
        <section className="panneau mb-4">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.postes}</dt>
              <dd data-test="postes">{libellePostes(joueur.postes)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.piedFort}</dt>
              <dd>{libellePied(joueur.piedFort)}</dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.age}</dt>
              <dd className="tabular-nums">
                {formaterNombre(ageEnAnnees(joueur.dateNaissance, aujourdhui))}{" "}
                {textes.fiche.ans}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-secondaire">{textes.fiche.neLe}</dt>
              <dd>{formaterDate(joueur.dateNaissance)}</dd>
            </div>
          </dl>

          <Link
            href={`/demo/joueurs/${joueur.id}?modifier=1`}
            className="bouton-secondaire mt-4 w-full"
            data-test="modifier"
          >
            {textes.fiche.modifier}
          </Link>
        </section>
      )}

      <section className="panneau mb-4">
        <TitrePanneau icone={Activity}>
          {textes.fiche.titreResultats}
          <KpiInfo id="evaluation.mesure" />
        </TitrePanneau>
        <p className="mt-1 mb-4 text-xs text-secondaire">{textes.fiche.sousTitreResultats}</p>

        {aucunResultat ? (
          <p className="text-sm text-secondaire" data-test="aucun-resultat">
            {textes.fiche.aucunResultat}
          </p>
        ) : (
          <ul className="space-y-4" data-test="resultats">
            {resultats.map((resultat, index) => (
              <LigneResultat
                key={resultat.protocole.id}
                resultat={resultat}
                infos={{
                  erreurType: index === premiereMesure,
                  rang: index === premierRang,
                  lecture: index === premiereLecture,
                }}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="panneau">
        <TitrePanneau icone={Timer}>{textes.fiche.titreJeu}</TitrePanneau>
        <dl className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs text-secondaire">
              {textes.fiche.minutes}
              <KpiInfo id="joueur.minutes" />
            </dt>
            <dd className="mesure" data-test="minutes">
              {formaterNombre(jeu.minutes)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-secondaire">
              {textes.fiche.matchsJoues}
              <KpiInfo id="joueur.matchs" />
            </dt>
            <dd className="mesure">{formaterNombre(jeu.matchsJoues)}</dd>
          </div>
          <div>
            <dt className="text-xs text-secondaire">
              {textes.fiche.buts}
              <KpiInfo id="joueur.buts" />
            </dt>
            <dd className="text-lg tabular-nums">{formaterNombre(jeu.buts)}</dd>
          </div>
          <div>
            <dt className="text-xs text-secondaire">
              {textes.fiche.passesD}
              <KpiInfo id="joueur.passes" />
            </dt>
            <dd className="text-lg tabular-nums">{formaterNombre(jeu.passesD)}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-secondaire">
              {textes.fiche.cartons}
              <KpiInfo id="joueur.cartons" />
            </dt>
            <dd className="text-lg tabular-nums">
              {formaterNombre(jeu.cartonsJaunes)} {textes.fiche.jaunes} ·{" "}
              {formaterNombre(jeu.cartonsRouges)} {textes.fiche.rouges}
            </dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
