import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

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
 * Accueil. Deux écrans en un, selon le rôle ACTIF (S-03). La navigation entre
 * modules n'est plus ici : elle est dans le menu ☰ de la barre (D64).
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
  const { clubId, contexte } = await lireClubActif();
  const active = contexte.active;
  const estStaff = active?.role === "responsable" || active?.role === "entraineur";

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
    </main>
  );
}
