import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { creerClub } from "@/lib/club/actions";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireContexte } from "@/lib/club/session";
import { CLUB_FICTIF, EQUIPES_FICTIVES, saisonProposee } from "@/lib/donnees/fictif";
import { messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreCreationClub };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/**
 * Création d'un club (S-02). La personne qui crée en devient le responsable,
 * dans la même transaction : la base ne laisse pas exister un club sans
 * responsable (fonction `creer_club`).
 *
 * Le formulaire est prérempli de valeurs FICTIVES : le club pilote est encore
 * « À COMPLÉTER » dans le PRD, et on ne bloque pas pour autant. Rien n'est
 * écrit avant le clic.
 */
export default async function PageNouveauClub({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { erreur } = await searchParams;
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const saison = saisonProposee(aujourdhui);

  // Dire tout de suite que la base n'est pas à jour, et pas après avoir rempli
  // tout le formulaire : c'est l'état dans lequel l'écran s'ouvre tant que la
  // migration 0002 n'est pas jouée.
  const { basePasAJour } = await lireContexte();

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/contexte" className="text-sm text-secondaire underline">
          {textes.contexte.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.creationClub.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.creationClub.sousTitre}</p>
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

      <p className="message-attention mb-4" data-test="valeurs-fictives">
        {textes.creationClub.valeursFictives}
      </p>

      <form action={creerClub} className="space-y-4" data-test="formulaire-club">
        <section className="panneau space-y-3">
          <div>
            <label className="etiquette" htmlFor="nom">
              {textes.creationClub.champNom}
            </label>
            <input
              id="nom"
              name="nom"
              className="champ"
              defaultValue={CLUB_FICTIF.nom}
              maxLength={80}
              required
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="ville">
              {textes.creationClub.champVille}
            </label>
            <input
              id="ville"
              name="ville"
              className="champ"
              defaultValue={CLUB_FICTIF.ville}
              maxLength={80}
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="pays">
              {textes.creationClub.champPays}
            </label>
            <input
              id="pays"
              name="pays"
              className="champ"
              defaultValue={CLUB_FICTIF.pays}
              maxLength={60}
            />
          </div>
        </section>

        <section className="panneau space-y-3">
          <label className="flex items-start gap-3 text-texte">
            <input
              type="checkbox"
              name="avecStructure"
              defaultChecked
              className="mt-1 size-5 shrink-0 accent-accent"
            />
            <span>
              <span className="font-semibold">{textes.creationClub.avecStructure}</span>
              <span className="mt-1 block text-sm text-secondaire">
                {textes.creationClub.avecStructureAide}
              </span>
            </span>
          </label>

          <div>
            <label className="etiquette" htmlFor="saisonLibelle">
              {textes.creationClub.champSaison}
            </label>
            <input
              id="saisonLibelle"
              name="saisonLibelle"
              className="champ"
              defaultValue={saison.libelle}
              maxLength={60}
            />
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="etiquette" htmlFor="saisonDebut">
                {textes.creationClub.champSaisonDebut}
              </label>
              <input
                id="saisonDebut"
                name="saisonDebut"
                type="date"
                className="champ"
                defaultValue={saison.debut}
              />
            </div>
            <div className="flex-1">
              <label className="etiquette" htmlFor="saisonFin">
                {textes.creationClub.champSaisonFin}
              </label>
              <input
                id="saisonFin"
                name="saisonFin"
                type="date"
                className="champ"
                defaultValue={saison.fin}
              />
            </div>
          </div>
          <div>
            <label className="etiquette" htmlFor="equipeSeniors">
              {textes.creationClub.champEquipeSeniors}
            </label>
            <input
              id="equipeSeniors"
              name="equipeSeniors"
              className="champ"
              defaultValue={EQUIPES_FICTIVES.seniors}
              maxLength={60}
            />
          </div>
          <div>
            <label className="etiquette" htmlFor="equipeReserve">
              {textes.creationClub.champEquipeReserve}
            </label>
            <input
              id="equipeReserve"
              name="equipeReserve"
              className="champ"
              defaultValue={EQUIPES_FICTIVES.reserve}
              maxLength={60}
            />
          </div>
        </section>

        <button type="submit" className="bouton-principal" data-test="bouton-creer-club">
          {textes.creationClub.bouton}
        </button>
      </form>
    </main>
  );
}
