import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreAccueil };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

/**
 * Accueil provisoire du palier 0-1 : le nom, la déconnexion, le laboratoire vidéo.
 * Protégé : personne de connectée → retour à E01.
 * Les accueils définitifs (E03 staff, E04 joueur) arrivent plus tard.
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

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <header className="mb-8">
        <p className="text-sm text-secondaire">{textes.accueil.bonjour}</p>
        <h1 className="titre-ecran mt-1 text-texte" data-test="nom-personne">
          {nom}
        </h1>
      </header>

      <section className="panneau">
        <p className="text-sm text-secondaire">{textes.accueil.accueilProvisoire}</p>
      </section>

      <Link href="/effectif" className="panneau mt-4 block" data-test="lien-effectif">
        <span className="font-semibold text-accent">{textes.accueil.lienEffectif}</span>
        <span className="mt-1 block text-sm text-secondaire">
          {textes.accueil.lienEffectifAide}
        </span>
      </Link>

      <Link href="/labo/video" className="panneau mt-4 block" data-test="lien-labo">
        <span className="font-semibold text-accent">{textes.accueil.lienLaboVideo}</span>
        <span className="mt-1 block text-sm text-secondaire">
          {textes.accueil.lienLaboVideoAide}
        </span>
      </Link>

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
