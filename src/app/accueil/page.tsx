import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { lireClubActif } from "@/lib/club/session";
import { libelleRole } from "@/lib/affichage";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

import { AccueilDuJoueur } from "./joueur";
import { AccueilDuStaff } from "./staff";

export const metadata: Metadata = { title: textes.meta.titreAccueil };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

/**
 * Accueil. Deux écrans en un, selon le rôle ACTIF (S-03) :
 *
 *  - E03, le staff : ce qu'il y a à faire — prochains rendez-vous, réponses qui
 *    manquent, journées pas encore publiées ;
 *  - E04, le joueur : son prochain rendez-vous, sa réponse, sa présence.
 *
 * Le rôle actif est celui choisi dans E02, pas « un rôle quelconque dans ce
 * club » : quelqu'un qui est responsable ET joueur, et qui choisit sa ligne
 * « Joueur », voit l'application comme un joueur. C'est tout l'objet du rôle
 * actif — et ça ne protège rien : la base refuse de toute façon.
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
  const { clubId, estResponsable, contexte } = await lireClubActif();
  const active = contexte.active;
  const estStaff = active?.role === "responsable" || active?.role === "entraineur";
  // Le laboratoire est un outil d'éducateur, mais quelqu'un qui n'a pas encore
  // de club n'est « joueur » de personne : il n'y a aucune raison de le lui
  // cacher. Seul un joueur ne le voit pas.
  const voitLeLabo = estStaff || active === null;

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-8">
        <p className="text-sm text-secondaire">{textes.accueil.bonjour}</p>
        <h1 className="titre-ecran mt-1 text-texte" data-test="nom-personne">
          {nom}
        </h1>
      </header>

      {contexte.basePasAJour ? (
        <p className="message-attention mb-4" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      ) : null}

      {active === null ? (
        <section className="panneau" data-test="sans-club">
          <p className="text-texte">{textes.accueil.sansClub}</p>
          <p className="mt-1 text-sm text-secondaire">{textes.accueil.sansClubAide}</p>
          <Link href="/club/nouveau" className="bouton-principal mt-4">
            {textes.accueil.lienCreerClub}
          </Link>
        </section>
      ) : (
        <section className="panneau" data-test="club-actif">
          <p className="text-sm text-secondaire">{textes.accueil.clubActif}</p>
          <p className="mt-1 text-lg font-semibold text-accent" data-test="nom-club-actif">
            {active.clubNom}
          </p>
          <p className="mt-1 text-sm text-secondaire">
            {libelleRole(active.role)}
            {active.equipeNom === null ? "" : ` · ${active.equipeNom}`}
          </p>
        </section>
      )}

      {clubId === null || contexte.basePasAJour ? null : estStaff ? (
        <AccueilDuStaff clubId={clubId} />
      ) : (
        <AccueilDuJoueur clubId={clubId} />
      )}

      {/* ---------------- Navigation ---------------- */}

      {estStaff ? (
        <>
          <Link href="/calendrier" className="panneau mt-4 block" data-test="lien-calendrier">
            <span className="font-semibold text-accent">{textes.accueil.lienCalendrier}</span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienCalendrierAide}
            </span>
          </Link>

          <Link href="/evaluations" className="panneau mt-4 block" data-test="lien-evaluations">
            <span className="font-semibold text-accent">{textes.accueil.lienEvaluations}</span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienEvaluationsAide}
            </span>
          </Link>

          <Link
            href="/statistiques"
            className="panneau mt-4 block"
            data-test="lien-statistiques"
          >
            <span className="font-semibold text-accent">
              {textes.accueil.lienStatistiques}
            </span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienStatistiquesAide}
            </span>
          </Link>

          <Link href="/presence" className="panneau mt-4 block" data-test="lien-presence">
            <span className="font-semibold text-accent">{textes.accueil.lienPresence}</span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienPresenceAide}
            </span>
          </Link>

          <Link href="/effectif" className="panneau mt-4 block" data-test="lien-effectif">
            <span className="font-semibold text-accent">{textes.accueil.lienEffectif}</span>
            <span className="mt-1 block text-sm text-secondaire">
              {textes.accueil.lienEffectifAide}
            </span>
          </Link>

        </>
      ) : (
        <Link href="/calendrier" className="panneau mt-4 block" data-test="lien-calendrier">
          <span className="font-semibold text-accent">{textes.accueil.lienCalendrier}</span>
          <span className="mt-1 block text-sm text-secondaire">
            {textes.accueil.lienCalendrierAide}
          </span>
        </Link>
      )}

      {voitLeLabo ? (
        <Link href="/labo/video" className="panneau mt-4 block" data-test="lien-labo">
          <span className="font-semibold text-accent">{textes.accueil.lienLaboVideo}</span>
          <span className="mt-1 block text-sm text-secondaire">
            {textes.accueil.lienLaboVideoAide}
          </span>
        </Link>
      ) : null}

      <Link href="/contexte" className="panneau mt-4 block" data-test="lien-contexte">
        <span className="font-semibold text-accent">{textes.accueil.lienContexte}</span>
        <span className="mt-1 block text-sm text-secondaire">
          {textes.accueil.lienContexteAide}
        </span>
      </Link>

      {estResponsable ? (
        <Link href="/club/parametres" className="panneau mt-4 block" data-test="lien-parametres">
          <span className="font-semibold text-accent">{textes.accueil.lienParametres}</span>
          <span className="mt-1 block text-sm text-secondaire">
            {textes.accueil.lienParametresAide}
          </span>
        </Link>
      ) : null}

      <section className="panneau mt-4">
        <h2 className="text-base">{textes.accueil.compte}</h2>
        <p className="mt-1 mb-4 text-sm text-secondaire" data-test="email-personne">
          {personne.email}
        </p>
        <BoutonDeconnexion />
      </section>
    </main>
  );
}
