import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Champ } from "@/components/Champ";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse } from "@/components/MessagesEtat";
import { creerClub } from "@/lib/club/actions";
import { lireContexte } from "@/lib/club/session";
import { CLUB_FICTIF, EQUIPES_FICTIVES, saisonProposee } from "@/lib/donnees/fictif";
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
    <CadreEcran>
      <EnTeteModule
        module={textes.creationClub.titre}
        sousTitre={textes.creationClub.sousTitre}
      />
      {basePasAJour ? <BasePasAJour className="mb-4" /> : null}
      <ErreurDeLAdresse code={erreur} />

      <p className="message-attention mb-4" data-test="valeurs-fictives">
        {textes.creationClub.valeursFictives}
      </p>

      <form action={creerClub} className="space-y-4" data-test="formulaire-club">
        <section className="panneau space-y-3">
          <Champ id="nom" libelle={textes.creationClub.champNom}>
            <input
              id="nom"
              name="nom"
              className="champ"
              defaultValue={CLUB_FICTIF.nom}
              maxLength={80}
              required
            />
          </Champ>
          <Champ id="ville" libelle={textes.creationClub.champVille}>
            <input
              id="ville"
              name="ville"
              className="champ"
              defaultValue={CLUB_FICTIF.ville}
              maxLength={80}
            />
          </Champ>
          <Champ id="pays" libelle={textes.creationClub.champPays}>
            <input
              id="pays"
              name="pays"
              className="champ"
              defaultValue={CLUB_FICTIF.pays}
              maxLength={60}
            />
          </Champ>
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

          <Champ id="saisonLibelle" libelle={textes.creationClub.champSaison}>
            <input
              id="saisonLibelle"
              name="saisonLibelle"
              className="champ"
              defaultValue={saison.libelle}
              maxLength={60}
            />
          </Champ>
          <div className="flex gap-3">
            <Champ
              id="saisonDebut"
              libelle={textes.creationClub.champSaisonDebut}
              className="min-w-0 flex-1"
            >
              <input
                id="saisonDebut"
                name="saisonDebut"
                type="date"
                className="champ"
                defaultValue={saison.debut}
              />
            </Champ>
            <Champ
              id="saisonFin"
              libelle={textes.creationClub.champSaisonFin}
              className="min-w-0 flex-1"
            >
              <input
                id="saisonFin"
                name="saisonFin"
                type="date"
                className="champ"
                defaultValue={saison.fin}
              />
            </Champ>
          </div>
          <Champ id="equipeSeniors" libelle={textes.creationClub.champEquipeSeniors}>
            <input
              id="equipeSeniors"
              name="equipeSeniors"
              className="champ"
              defaultValue={EQUIPES_FICTIVES.seniors}
              maxLength={60}
            />
          </Champ>
          <Champ id="equipeReserve" libelle={textes.creationClub.champEquipeReserve}>
            <input
              id="equipeReserve"
              name="equipeReserve"
              className="champ"
              defaultValue={EQUIPES_FICTIVES.reserve}
              maxLength={60}
            />
          </Champ>
        </section>

        <button type="submit" className="bouton-principal" data-test="bouton-creer-club">
          {textes.creationClub.bouton}
        </button>
      </form>
    </CadreEcran>
  );
}
