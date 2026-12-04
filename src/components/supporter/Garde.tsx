import { Megaphone } from "@/components/Pictos";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { ErreurDeLAdresse } from "@/components/MessagesEtat";
import { TitrePanneau } from "@/components/TitrePanneau";
import { rejoindreEspaceSupporter } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.supporter;

/** La migration 0018 n'est pas jouée : l'écran le dit au lieu de planter. */
export function SupporterPasAJour() {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} />
      <p className="message-attention text-sm" data-test="supporter-pas-a-jour">
        {T.pasAJour}
      </p>
    </CadreEcran>
  );
}

/**
 * Connecté, mais pas encore supporter : la case « J'ai 15 ans ou plus », puis
 * on entre. Vaut aussi pour un joueur ou un membre du staff qui veut suivre un
 * club comme supporter.
 */
export function RejoindreSupporter({
  erreur,
  suite,
}: {
  erreur?: string | undefined;
  /** L'écran où revenir ensuite (un lien partagé vers un Short, D89). */
  suite?: string | undefined;
}) {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} sousTitre={T.accroche} />
      <ErreurDeLAdresse code={erreur} />
      <section className="panneau" data-test="rejoindre-supporter">
        <TitrePanneau icone={Megaphone}>{T.rejoindreTitre}</TitrePanneau>
        <p className="mt-2 text-sm text-secondaire">{T.rejoindreTexte}</p>
        <form action={rejoindreEspaceSupporter} className="mt-4 space-y-4">
          {suite === undefined ? null : <input type="hidden" name="suite" value={suite} />}
          <label className="flex items-start gap-3 text-sm text-texte">
            <input type="checkbox" name="quinzeAns" value="1" required className="mt-1 size-5 accent-accent" data-test="case-quinze-ans" />
            <span>
              {T.quinzeAns}
              <span className="block text-xs text-secondaire">{T.quinzeAnsAide}</span>
            </span>
          </label>
          <button type="submit" className="bouton-principal" data-test="rejoindre">
            {T.rejoindre}
          </button>
        </form>
      </section>
    </CadreEcran>
  );
}
