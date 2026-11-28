import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { remplirDemonstration } from "@/lib/joueurs/actions";
import { listerJoueurs } from "@/lib/joueurs/depot";
import { estPoste, POSTES, type Poste } from "@/lib/joueurs/types";
import { libellePostes } from "@/lib/affichage";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { formaterNombre } from "@/lib/metier";
import { VueTerrain } from "@/components/VueTerrain";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEffectif };
export const dynamic = "force-dynamic";

type Parametres = { equipe?: string; poste?: string; q?: string; erreur?: string; vue?: string };

/**
 * E06 — liste de l'effectif, sur la vraie base.
 *
 * Ce que chacun voit est décidé par la RLS : un responsable voit tout son club,
 * un entraîneur ses équipes, un joueur lui-même. Cet écran demande tout et
 * affiche ce que la base lui rend.
 */
export default async function PageEffectif({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let equipes;
  let effectif;
  try {
    equipes = await listerEquipes(clubId);
    // Un formulaire GET envoie TOUS ses champs, même vides : `equipe=&poste=…`.
    // Pris tel quel, le champ vide filtrait sur une équipe sans identifiant et
    // la liste se vidait dès qu'on filtrait par poste seul. On ne retient donc
    // qu'une équipe qui existe vraiment dans ce club.
    const equipeChoisie = equipes.some((equipe) => equipe.id === parametres.equipe)
      ? parametres.equipe
      : undefined;
    const recherche = (parametres.q ?? "").trim();

    effectif = await listerJoueurs(clubId, {
      equipeId: equipeChoisie,
      poste: estPoste(parametres.poste) ? parametres.poste : undefined,
      recherche: recherche.length > 0 ? recherche : undefined,
    });
  } catch (souci) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  if (effectif.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }

  const joueurs = effectif.joueurs;
  const surLeTerrain = parametres.vue === "terrain";
  const filtreActif =
    equipes.some((equipe) => equipe.id === parametres.equipe) ||
    estPoste(parametres.poste) ||
    (parametres.q ?? "").trim().length > 0;

  return (
    <Cadre>
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <form className="panneau mb-4 space-y-3" method="get" data-test="filtres">
        <div>
          <label className="etiquette" htmlFor="equipe">
            {textes.effectif.filtreEquipe}
          </label>
          <select
            id="equipe"
            name="equipe"
            className="champ"
            defaultValue={parametres.equipe ?? ""}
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
          <select
            id="poste"
            name="poste"
            className="champ"
            defaultValue={parametres.poste ?? ""}
          >
            <option value="">{textes.effectif.tous}</option>
            {POSTES.map((poste) => (
              <option key={poste} value={poste}>
                {textes.postes[poste as Poste]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="q">
            {textes.effectif.recherche}
          </label>
          <input id="q" name="q" className="champ" defaultValue={parametres.q ?? ""} />
        </div>

        <div className="flex gap-3">
          <button type="submit" className="bouton-principal" data-test="filtrer">
            {textes.effectif.filtrer}
          </button>
          {filtreActif ? (
            <Link href="/effectif" className="bouton-secondaire">
              {textes.effectif.effacerFiltres}
            </Link>
          ) : null}
        </div>
      </form>

      <p className="mb-4 text-sm text-secondaire" data-test="compte">
        {formaterNombre(joueurs.length)}{" "}
        {joueurs.length <= 1 ? textes.effectif.compteUn : textes.effectif.compte}
      </p>

      {joueurs.length === 0 ? (
        filtreActif ? (
          <p className="panneau text-sm text-secondaire" data-test="aucun-joueur">
            {textes.effectif.aucunJoueur}
          </p>
        ) : (
          <section className="panneau" data-test="effectif-vide">
            <p className="text-texte">
              {estResponsable
                ? textes.effectif.effectifVide
                : textes.effectif.effectifVidePourVous}
            </p>
            <p className="mt-1 text-sm text-secondaire">
              {estResponsable
                ? textes.effectif.effectifVideAide
                : textes.effectif.effectifVidePourVousAide}
            </p>

            {estResponsable ? (
              <form action={remplirDemonstration} className="mt-4">
                <p className="message-attention mb-3 text-xs">
                  {textes.effectif.remplirDemoAide}
                </p>
                <button
                  type="submit"
                  className="bouton-secondaire w-full"
                  data-test="remplir-demo"
                >
                  {textes.effectif.remplirDemo}
                </button>
              </form>
            ) : null}
          </section>
        )
      ) : surLeTerrain ? (
        <VueTerrain
          joueurs={joueurs.map(({ joueur, equipes: siennes, evalue }) => ({
            id: joueur.id,
            nom: `${joueur.prenom} ${joueur.nom}`,
            numero: joueur.numero,
            postes: joueur.postes,
            detail: evalue
              ? (siennes[0]?.nom ?? textes.effectif.sansEquipe)
              : textes.mesure.nonEvalue,
          }))}
          lien={(joueurId) => `/joueurs/${joueurId}`}
        />
      ) : (
        <ul className="space-y-3" data-test="liste-joueurs">
          {joueurs.map(({ joueur, equipes: siennes, evalue, numeroEnDoublon }) => (
            <li key={joueur.id}>
              <Link
                href={`/joueurs/${joueur.id}`}
                className="panneau block"
                data-test="joueur"
              >
                <p className="font-semibold text-texte">
                  {joueur.numero === null ? "" : `${formaterNombre(joueur.numero)} · `}
                  <span data-test="nom-du-joueur">
                    {joueur.prenom} {joueur.nom}
                  </span>
                </p>
                <p className="mt-1 text-sm text-secondaire">
                  {siennes.length === 0
                    ? textes.effectif.sansEquipe
                    : siennes.map((equipe) => equipe.nom).join(" · ")}
                  {" · "}
                  {libellePostes(joueur.postes)}
                </p>
                {numeroEnDoublon ? (
                  <p className="mt-1 text-xs text-incertain" data-test="numero-doublon">
                    {textes.effectif.numeroDoublon}
                  </p>
                ) : null}
                {evalue ? null : (
                  <p className="mt-1 text-xs text-secondaire" data-test="non-evalue">
                    {textes.mesure.nonEvalue}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        href={lienAvecVue(parametres, surLeTerrain ? null : "terrain")}
        className="bouton-secondaire mt-4 w-full"
        data-test="basculer-vue"
      >
        {surLeTerrain ? textes.terrain.vueListe : textes.terrain.vueTerrain}
      </Link>

      <Link href="/joueurs/nouveau" className="bouton-principal mt-4" data-test="ajouter-joueur">
        {textes.effectif.ajouterJoueur}
      </Link>

      <Link href="/demo/effectif" className="panneau mt-4 block" data-test="lien-maquette">
        <span className="font-semibold text-accent">{textes.effectif.lienMaquette}</span>
        <span className="mt-1 block text-sm text-secondaire">
          {textes.effectif.lienMaquetteAide}
        </span>
      </Link>
    </Cadre>
  );
}

/** Garde les filtres en place quand on bascule entre la liste et le terrain. */
function lienAvecVue(parametres: Parametres, vue: string | null): string {
  const parties = new URLSearchParams();
  if (parametres.equipe !== undefined && parametres.equipe.length > 0) {
    parties.set("equipe", parametres.equipe);
  }
  if (parametres.poste !== undefined && parametres.poste.length > 0) {
    parties.set("poste", parametres.poste);
  }
  if (parametres.q !== undefined && parametres.q.length > 0) parties.set("q", parametres.q);
  if (vue !== null) parties.set("vue", vue);
  const suite = parties.toString();
  return suite.length === 0 ? "/effectif" : `/effectif?${suite}`;
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.accueil.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.effectif.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.effectif.sousTitre}</p>
      </header>
      {children}
    </main>
  );
}
