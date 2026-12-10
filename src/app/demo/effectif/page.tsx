import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";

import { BandeauDemo } from "@/components/BandeauDemo";
import { listerEquipes, listerJoueurs } from "@/lib/donnees/depot";
import { POSTES, type Poste } from "@/lib/donnees/types";
import { libellePostes } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEffectif };
// L\'interrupteur se lit à chaque visite, pas une fois à la construction.
export const dynamic = "force-dynamic";

type Parametres = { equipe?: string; poste?: string; q?: string };

function estPoste(valeur: string | undefined): valeur is Poste {
  return valeur !== undefined && (POSTES as readonly string[]).includes(valeur);
}

/** E06 — liste de l'effectif, avec filtres par équipe et par poste. */
export default async function PageEffectif({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  const parametres = await searchParams;
  const equipes = await listerEquipes();

  const equipeChoisie = equipes.some((equipe) => equipe.id === parametres.equipe)
    ? parametres.equipe
    : undefined;
  const posteChoisi = estPoste(parametres.poste) ? parametres.poste : undefined;
  const recherche = parametres.q ?? "";

  const joueurs = await listerJoueurs({
    equipeId: equipeChoisie,
    poste: posteChoisi,
    recherche,
  });

  const filtreActif =
    equipeChoisie !== undefined || posteChoisi !== undefined || recherche.length > 0;

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.accueil.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.effectif.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.effectif.sousTitre}</p>
      </header>

      <BandeauDemo />

      <form className="filtres-demo panneau mb-4 space-y-3" method="get" data-test="filtres">
        <div>
          <label className="etiquette" htmlFor="equipe">
            {textes.effectif.filtreEquipe}
          </label>
          <select
            id="equipe"
            name="equipe"
            defaultValue={equipeChoisie ?? ""}
            className="champ"
          >
            <option value="">{textes.effectif.toutes}</option>
            {equipes.map((equipe) => (
              <option key={equipe.id} value={equipe.id}>
                {equipe.nom}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="poste">
            {textes.effectif.filtrePoste}
          </label>
          <select id="poste" name="poste" defaultValue={posteChoisi ?? ""} className="champ">
            <option value="">{textes.effectif.tous}</option>
            {POSTES.map((poste) => (
              <option key={poste} value={poste}>
                {textes.postes[poste]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="q">
            {textes.effectif.recherche}
          </label>
          <input id="q" name="q" type="search" defaultValue={recherche} className="champ" />
        </div>

        <button type="submit" className="bouton-principal" data-test="filtrer">
          {textes.effectif.filtrer}
        </button>

        {filtreActif ? (
          <Link
            href="/demo/effectif"
            className="block pt-1 text-center text-sm text-secondaire underline"
          >
            {textes.effectif.effacerFiltres}
          </Link>
        ) : null}
      </form>

      <p className="mb-3 text-sm text-secondaire" data-test="nombre-joueurs">
        {formaterNombre(joueurs.length)}{" "}
        {joueurs.length === 1 ? textes.effectif.compteUn : textes.effectif.compte}
      </p>

      {joueurs.length === 0 ? (
        <p className="panneau text-sm text-secondaire" data-test="aucun-joueur">
          {textes.effectif.aucunJoueur}
        </p>
      ) : (
        <ul className="liste-demo space-y-3" data-test="liste-joueurs">
          {joueurs.map(({ joueur, equipeNom, evalue, matchsJoues }) => (
            <li key={joueur.id}>
              <Link href={`/demo/joueurs/${joueur.id}`} className="panneau block" data-test="joueur">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-lg font-semibold">
                    {joueur.prenom} {joueur.nom}
                  </span>
                  <span className="shrink-0 text-xl tabular-nums text-accent">
                    {formaterNombre(joueur.numero)}
                  </span>
                </div>

                <p className="mt-1 text-sm text-secondaire">
                  {libellePostes(joueur.postes)} · {equipeNom}
                </p>

                <dl className="mt-3 flex gap-5 text-sm">
                  <div>
                    <dt className="text-xs text-secondaire">{textes.effectif.matchs}</dt>
                    <dd className="tabular-nums">{formaterNombre(matchsJoues)}</dd>
                  </div>
                </dl>

                {evalue ? null : (
                  <p className="mt-3 text-xs text-secondaire" data-test="non-evalue">
                    {textes.mesure.nonEvalue}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
