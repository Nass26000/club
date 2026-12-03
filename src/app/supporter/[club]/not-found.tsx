import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { PiedSupporter } from "@/components/supporter/PiedSupporter";
import { changerDeClub } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.supporter;

/**
 * Club inexistant ou plus publié (D86) : la même réponse dans les deux cas. Le
 * bouton efface le club retenu, sinon le supporter y reviendrait pendant un an.
 */
export default function ClubIntrouvable() {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} retour={{ libelle: T.titre, href: "/supporter?choisir=1" }} />
      <p className="panneau text-sm text-secondaire" data-test="club-introuvable">
        {T.clubIntrouvable}
      </p>
      <form action={changerDeClub} className="mt-4">
        <button type="submit" className="bouton-principal" data-test="changer-de-club">
          {T.changerDeClub}
        </button>
      </form>
      <PiedSupporter />
    </CadreEcran>
  );
}
