import { MarqueEvenement } from "@/components/Icones";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { HeroClub, RaccourcisAccueil } from "@/components/AccueilVisuel";
import { BandeauDemo } from "@/components/BandeauDemo";
import { ArrowUpRight, CalendarDays, TrendingUp } from "@/components/Pictos";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate } from "@/lib/affichage";
import { listerEquipes, listerJoueurs, lireEspaceJoueurDemo } from "@/lib/donnees/depot";
import { bilanDesTests } from "@/lib/evolution/calculs";
import { formaterNombre } from "@/lib/metier";

export const metadata: Metadata = { title: textes.interface.apercuTitre };
// L\'interrupteur se lit à chaque visite, pas une fois à la construction.
export const dynamic = "force-dynamic";

export default async function ApercuApplication() {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  const [equipes, joueurs, espace] = await Promise.all([
    listerEquipes(),
    listerJoueurs(),
    lireEspaceJoueurDemo(),
  ]);
  const bilan = bilanDesTests(espace.tests);
  return (
    <main className="mx-auto w-full">
      <header className="accueil-entete">
        <div>
          <p className="accueil-date">{textes.interface.espaceCollectif}</p>
          <h1 className="titre-ecran">{textes.interface.vueEnsemble}</h1>
          <p className="mt-2 text-sm text-secondaire">{textes.interface.longueurAvance}</p>
        </div>
        <Link className="bouton-secondaire" href="/connexion">
          {textes.interface.monEspace}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </header>
      <BandeauDemo />
      <HeroClub
        nom={textes.interface.apercuNom}
        detail={textes.interface.apercuDescription}
        href="/demo/effectif"
        action={textes.interface.decouvrirEffectif}
      />
      <dl className="resume-chiffres">
        <div>
          <dt>{textes.interface.joueursClub}</dt>
          <dd>
            {formaterNombre(joueurs.length)}
            <span className="ml-2 text-sm font-normal text-secondaire">
              {textes.interface.joueurs}
            </span>
          </dd>
        </div>
        <div>
          <dt>{textes.interface.equipes}</dt>
          <dd>
            {formaterNombre(equipes.length)}
            <span className="ml-2 text-sm font-normal text-secondaire">
              {textes.interface.groupes}
            </span>
          </dd>
        </div>
        <div>
          <dt>{textes.interface.joueursEvalues}</dt>
          <dd>{formaterNombre(joueurs.filter((j) => j.evalue).length)}</dd>
        </div>
      </dl>
      <RaccourcisAccueil demo demoActif={accesRapideActif()} />
      <div className="accueil-grille">
        <section className="panneau">
          <TitrePanneau icone={CalendarDays}>{textes.interface.rendezVousJoueur}</TitrePanneau>
          <p className="mt-2 text-xs text-secondaire">
            {textes.interface.programmeDe} {espace.identite.prenom} ·{" "}
            {textes.interface.donneesFictives}
          </p>
          <ul className="mt-5 space-y-3">
            {espace.aVenir.slice(0, 3).map((rdv) => (
              <li key={rdv.id}>
                <Link
                  href="/demo/evolution?onglet=entrainement"
                  className="carte-rendez-vous items-center"
                  data-type={rdv.type}
                >
                  <MarqueEvenement type={rdv.type} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {rdv.type === "match"
                        ? textes.evenements.match
                        : textes.evenements.seance}
                      {rdv.adversaire ? ` · ${rdv.adversaire}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-secondaire">
                      {formaterDate(rdv.date)}
                      {rdv.heure ? ` · ${rdv.heure}` : ""} · {rdv.equipeNom}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-secondaire"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="panneau">
          <TitrePanneau icone={TrendingUp}>
            {textes.interface.progressionConstruit}
          </TitrePanneau>
          <p className="mt-4 text-sm text-secondaire">
            {espace.identite.prenom} {espace.identite.nom}
          </p>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="text-5xl font-semibold tracking-tight text-accent">
              {bilan.progres}
            </span>
            <span className="text-sm text-secondaire">{textes.interface.testsProgres}</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-secondaire">
            {textes.interface.progressionDescription}
          </p>
          <Link href="/demo/evolution" className="bouton-secondaire mt-6">
            {textes.interface.explorerEvolution}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </main>
  );
}
