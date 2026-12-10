import type { Metadata } from "next";
import { Shield } from "@/components/Pictos";
import { HeroClub, RaccourcisAccueil } from "@/components/AccueilVisuel";
import Link from "next/link";
import { redirect } from "next/navigation";

import { lireClubActif } from "@/lib/club/session";
import { libelleRole } from "@/lib/affichage";
import { modeNavigation } from "@/lib/navigation/menu";
import { BasePasAJour } from "@/components/MessagesEtat";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { lireMonSuivi } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

import { AccueilDuJoueur } from "./joueur";
import { AccueilDuStaff } from "./staff";

export const metadata: Metadata = { title: textes.meta.titreAccueil };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

/**
 * Accueil. Deux écrans en un, selon le rôle ACTIF (S-03). La navigation entre
 * modules n'est plus ici : elle est dans le menu ☰ de la barre (D64).
 *
 *  - E03, le staff : ce qu'il y a à faire — prochains rendez-vous, réponses qui
 *    manquent, journées pas encore publiées ;
 *  - E04, le joueur : ses prochains rendez-vous et ses résultats.
 *
 * Le rôle actif est le plus élevé du club rejoint le plus récemment (D74). Il
 * ne protège rien : la base refuse de toute façon.
 */
export default async function PageAccueil() {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const supabase = await clientServeur();
  // Lecture de SA propre ligne : c'est la RLS qui l'autorise, pas l'affichage.
  const { data: profil } = await supabase
    .from("profiles")
    .select("nom")
    .eq("id", personne.id)
    .maybeSingle<{ nom: string }>();

  const nom = profil?.nom ?? personne.email ?? textes.accueil.sansNom;
  const { clubId, contexte } = await lireClubActif();
  const active = contexte.active;
  // Un compte supporter sans club a son interface à lui (D87).
  if (
    active === null &&
    !contexte.basePasAJour &&
    modeNavigation(null, await lireMonSuivi().catch(() => "inconnu" as const)) === "supporter"
  ) {
    redirect("/supporter");
  }
  const estStaff = active?.role === "responsable" || active?.role === "entraineur";

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="accueil-entete">
        <div>
          <p className="accueil-date">
            {new Intl.DateTimeFormat("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "Europe/Paris",
            }).format(new Date())}
          </p>
          <p className="mt-4 text-sm text-secondaire">{textes.accueil.bonjour}</p>
          <h1 className="titre-ecran mt-1 text-texte" data-test="nom-personne">
            {nom}
          </h1>
        </div>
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
            href={estStaff ? "/effectif" : "/evolution"}
            action={
              estStaff ? textes.interface.retrouverEffectif : textes.interface.voirProgression
            }
          />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="flex items-center gap-2 text-sm text-texte/80">
              <Shield className="size-5 text-accent" aria-hidden="true" />
              {textes.accueil.clubActif}
            </p>
            <p className="mt-1 text-lg font-semibold text-accent" data-test="nom-club-actif">
              {active.clubNom}
            </p>
            <p className="mt-1 text-sm text-secondaire">
              {libelleRole(active.role)}
              {active.equipeNom === null ? "" : ` · ${active.equipeNom}`}
            </p>
          </div>
          <RaccourcisAccueil joueur={!estStaff} />
        </section>
      )}

      {clubId === null || contexte.basePasAJour ? null : estStaff ? (
        <AccueilDuStaff clubId={clubId} />
      ) : (
        <AccueilDuJoueur clubId={clubId} />
      )}
    </main>
  );
}
