import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { choisirContexte } from "@/lib/club/actions";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireContexte } from "@/lib/club/session";
import { libelleRole } from "@/lib/affichage";
import { messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreContexte };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/**
 * E02 — choix du club et du rôle actif (S-03).
 *
 * Changer de contexte ne change que ce qu'on AFFICHE. Ce qui protège les
 * données, c'est la RLS : un cookie trafiqué ne donne accès à rien.
 */
export default async function PageContexte({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { erreur } = await searchParams;
  const { adhesions, active, basePasAJour } = await lireContexte();

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.contexte.retourAccueil}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.contexte.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.contexte.sousTitre}</p>
      </header>

      {basePasAJour ? (
        <p className="message-attention mb-4" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      ) : null}

      {estCodeErreurBase(erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(erreur)}
        </p>
      ) : null}

      {adhesions.length === 0 ? (
        <section className="panneau" data-test="aucune-adhesion">
          <p className="text-texte">{textes.contexte.aucuneAdhesion}</p>
          <p className="mt-1 text-sm text-secondaire">{textes.contexte.aucuneAdhesionAide}</p>
        </section>
      ) : (
        <ul className="space-y-3" data-test="liste-adhesions">
          {adhesions.map((adhesion) => {
            const estActive = adhesion.id === active?.id;
            return (
              <li
                key={adhesion.id}
                className={`panneau ${estActive ? "border-accent/60" : ""}`}
                data-test="adhesion"
              >
                <h2 className="text-lg text-texte">{adhesion.clubNom}</h2>
                <p className="mt-1 text-sm text-secondaire">
                  {textes.contexte.role} : {libelleRole(adhesion.role)}
                  {adhesion.equipeNom === null ? "" : ` · ${adhesion.equipeNom}`}
                </p>

                {estActive ? (
                  <p className="mt-3 text-sm font-semibold text-accent" data-test="adhesion-active">
                    {textes.contexte.actif}
                  </p>
                ) : (
                  <form action={choisirContexte} className="mt-3">
                    <input type="hidden" name="adhesionId" value={adhesion.id} />
                    <button type="submit" className="bouton-secondaire w-full">
                      {textes.contexte.choisir}
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Link href="/club/nouveau" className="bouton-principal mt-6" data-test="lien-creer-club">
        {textes.contexte.creerUnClub}
      </Link>
    </main>
  );
}
