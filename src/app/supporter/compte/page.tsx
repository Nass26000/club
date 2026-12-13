import { Trash2, UserRound } from "@/components/Pictos";
import type { Metadata } from "next";

import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { ErreurDeLAdresse } from "@/components/MessagesEtat";
import { RejoindreSupporter, SupporterPasAJour } from "@/components/supporter/Garde";
import { TitrePanneau } from "@/components/TitrePanneau";
import { supprimerMonCompte } from "@/lib/supporter/actions";
import { exigerConnexion } from "@/lib/modules/acces";
import { personneConnectee } from "@/lib/supabase/serveur";
import { listerClubsPublics, lireMonSuivi } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporterCompte };
export const dynamic = "force-dynamic";

const T = textes.supporter;

type Parametres = { erreur?: string | string[] };

/**
 * « Mon compte » du supporter (D87) : ce que CLUB XI garde de lui, la
 * déconnexion et la suppression du compte (RGPD), effacé tout de suite.
 */
export default async function PageCompteSupporter({ searchParams }: { searchParams: Promise<Parametres> }) {
  const brut = await searchParams;
  const erreur = Array.isArray(brut.erreur) ? brut.erreur[0] : brut.erreur;
  await exigerConnexion("/supporter/compte", { espace: "supporter" });
  const email = (await personneConnectee())?.email ?? null;
  const suivi = await lireMonSuivi();
  if (suivi === "pas-a-jour") return <SupporterPasAJour />;
  if (suivi === "non") return <RejoindreSupporter />;

  let nomClub: string | null = null;
  if (suivi.clubId !== null) {
    const clubs = await listerClubsPublics().catch(() => []);
    nomClub = clubs === "pas-a-jour" ? null : (clubs.find((club) => club.id === suivi.clubId)?.nom ?? null);
  }

  return (
    <CadreEcran>
      <EnTeteModule module={T.compteTitre} sousTitre={T.titre} retour={{ libelle: T.titre, href: "/supporter" }} />
      <ErreurDeLAdresse code={erreur} />

      <section className="panneau" data-test="mon-compte">
        <TitrePanneau icone={UserRound}>{T.compteTitre}</TitrePanneau>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex flex-wrap justify-between gap-x-3">
            <dt className="text-secondaire">{T.compteEmail}</dt>
            <dd className="min-w-0 break-all text-texte">{email ?? ""}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-secondaire">{T.compteClub}</dt>
            <dd className="text-right text-texte" data-test="club-suivi">
              {nomClub ?? T.compteAucunClub}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-secondaire">{T.compteDonnees}</p>
        <div className="mt-4">
          <BoutonDeconnexion destination="/connexion" />
        </div>
      </section>

      <section id="supprimer" className="panneau mt-4" data-test="supprimer-compte">
        <TitrePanneau icone={Trash2}>{T.supprimerTitre}</TitrePanneau>
        <p className="mt-2 text-sm text-secondaire">{T.supprimerTexte}</p>
        <form action={supprimerMonCompte} className="mt-4 space-y-4">
          <label className="flex items-start gap-3 text-sm text-texte">
            <input type="checkbox" name="confirmer" value="1" required className="mt-1 size-5 accent-accent" data-test="confirmer-suppression" />
            <span>{T.supprimerConfirmer}</span>
          </label>
          <button type="submit" className="bouton-secondaire w-full" data-test="supprimer">
            {T.supprimer}
          </button>
        </form>
      </section>
    </CadreEcran>
  );
}
