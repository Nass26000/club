import type { Metadata } from "next";
import { HeroClub, RaccourcisAccueil } from "@/components/AccueilVisuel";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { estStaff as estStaffRole } from "@/lib/club/roles";
import { lireClubActif } from "@/lib/club/session";
import { libelleRole } from "@/lib/affichage";
import { exigerConnexion, moduleOuvertPour } from "@/lib/modules/acces";
import { moduleParId, type IdModule } from "@/lib/modules/registre";
import { BasePasAJour } from "@/components/MessagesEtat";
import { MeteoAccueil, MeteoEnAttente } from "@/components/MeteoAccueil";
import { LogoClub } from "@/components/club/LogoClub";
import { adresseLogoClub } from "@/lib/club/logo";
import { meteoDeLaVille } from "@/lib/meteo/meteo";
import { textes } from "@/textes/fr";

import { AccueilDuJoueur } from "./joueur";
import { AccueilDuStaff } from "./staff";

export const metadata: Metadata = { title: textes.meta.titreAccueil };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

/**
 * Accueil. Deux écrans en un, selon le rôle ACTIF (S-03). La navigation entre
 * modules est dans le cercle XI (D90) ; ici, des raccourcis vers les modules
 * ouverts (ceux qu'Autorisations a fermés n'apparaissent pas, D103).
 *
 *  - E03, le staff : ce qu'il y a à faire — prochains rendez-vous, réponses qui
 *    manquent, journées pas encore publiées ;
 *  - E04, le joueur : ses prochains rendez-vous et ses résultats.
 *
 * Le rôle actif est le plus élevé du club rejoint le plus récemment (D74). Il
 * ne protège rien : la base refuse de toute façon.
 */
export default async function PageAccueil({
  searchParams,
}: {
  searchParams: Promise<{ fiche?: string }>;
}) {
  // Non connecté : vers la connexion.
  const acces = await exigerConnexion();
  // Un compte supporter sans club a son interface à lui (D87).
  if (acces.mode === "supporter") redirect("/supporter");

  const { clubId, contexte } = await lireClubActif();
  const logo = clubId === null ? null : await adresseLogoClub(clubId);
  const active = contexte.active;
  const estStaff = estStaffRole(active?.role);
  // Les modules fermés dans Autorisations (D103) : ni raccourci ni lien vers eux.
  const ouvert = (id: IdModule) => {
    const definition = moduleParId(id);
    return definition !== null && moduleOuvertPour(acces, definition);
  };
  const heros = estStaff
    ? {
        module: "effectif" as const,
        href: "/effectif",
        action: textes.interface.retrouverEffectif,
      }
    : {
        module: "evolution" as const,
        href: "/evolution",
        action: textes.interface.voirProgression,
      };
  const avecHeros = ouvert(heros.module);

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      {/* La date et la météo sur 3 jours, à la place du « Bonjour » (D109). */}
      <header className="accueil-entete accueil-entete-meteo">
        <h1 className="titre-ecran first-letter:uppercase" data-test="accueil-date">
          {new Intl.DateTimeFormat("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            timeZone: "Europe/Paris",
          }).format(new Date())}
        </h1>
        {/* La météo vient d'un autre site : l'accueil s'affiche sans l'attendre. */}
        {active === null ? null : (
          <Suspense fallback={<MeteoEnAttente />}>
            <MeteoDuClub ville={active.clubVille} />
          </Suspense>
        )}
        {/* Sous la météo : le logo du club, son nom et le rôle (D110). */}
        {active === null ? null : (
          <div className="accueil-club" data-test="club-actif-entete">
            <LogoClub adresse={logo} club={active.clubNom} taille={44} />
            <div className="min-w-0">
              <p className="accueil-club-nom" data-test="nom-club-actif">
                {active.clubNom}
              </p>
              <p className="text-sm text-secondaire">
                {libelleRole(active.role)}
                {active.equipeNom === null ? "" : ` · ${active.equipeNom}`}
              </p>
            </div>
          </div>
        )}
      </header>

      {contexte.basePasAJour ? <BasePasAJour className="mb-4" /> : null}

      {active === null ? (
        <section className="panneau" data-test="sans-club">
          <p className="text-texte">{textes.accueil.sansClub}</p>
          <p className="mt-1 text-sm text-secondaire">{textes.accueil.sansClubAide}</p>
          <Link href="/club/nouveau" className="bouton-principal mt-4">
            {textes.accueil.lienCreerClub}
          </Link>
        </section>
      ) : (
        <section data-test="club-actif">
          <HeroClub
            nom={active.clubNom}
            detail={estStaff ? textes.interface.heroStaff : textes.interface.heroJoueur}
            href={avecHeros ? heros.href : undefined}
            action={avecHeros ? heros.action : undefined}
            logo={
              logo === null ? undefined : (
                <LogoClub adresse={logo} club={active.clubNom} taille={18} />
              )
            }
          />
          <RaccourcisAccueil
            joueur={!estStaff}
            qui={acces.mode === "inconnu" ? null : acces.qui}
            fermes={acces.fermes}
          />
        </section>
      )}

      {clubId === null || contexte.basePasAJour ? null : (
        <Suspense
          fallback={<div className="squelette mt-4 h-40 rounded-2xl" aria-busy="true" />}
        >
          {estStaff ? (
            <AccueilDuStaff
              clubId={clubId}
              avecCalendrier={ouvert("calendrier")}
              avecEffectif={ouvert("effectif")}
            />
          ) : (
            <AccueilDuJoueur
              clubId={clubId}
              avecCalendrier={ouvert("calendrier")}
              avecEvolution={ouvert("evolution")}
              avecEffacements={!ouvert("quete") || !ouvert("sante")}
              proposerChoix={(await searchParams).fiche !== "plus-tard"}
            />
          )}
        </Suspense>
      )}
    </main>
  );
}

/** La ville vient de l'adhésion déjà lue : la RLS ne la donne qu'aux membres. */
async function MeteoDuClub({ ville }: { ville: string | null | undefined }) {
  return <MeteoAccueil resultat={await meteoDeLaVille(ville)} />;
}
