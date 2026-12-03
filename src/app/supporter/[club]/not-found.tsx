import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { changerDeClub } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.supporter;

/**
 * Club inexistant ou plus publié (D86) : la même réponse dans les deux cas. Le
 * bouton oublie le club suivi (D87), sinon le supporter y reviendrait à chaque visite.
 */
export default function ClubIntrouvable() {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} retour={{ libelle: T.choisirTitre, href: "/supporter/choisir" }} />
      <p className="panneau text-sm text-secondaire" data-test="club-introuvable">
        {T.clubIntrouvable}
      </p>
      <form action={changerDeClub} className="mt-4">
        <button type="submit" className="bouton-principal" data-test="changer-de-club">
          {T.changerDeClub}
        </button>
      </form>
    </CadreEcran>
  );
}
