import { Eye, EyeOff } from "@/components/Pictos";

import { TitrePanneau } from "@/components/TitrePanneau";
import { textes } from "@/textes/fr";

const T = textes.quete.classement;

/**
 * Le choix d'apparaître dans le classement avec son nom et sa photo (D80).
 * Non par défaut, révocable. Rangé dans l'onglet Progression : l'onglet
 * Classement ne montre que le classement (demande de Nassim).
 */
export function VisibiliteClassement({
  visible,
  action,
}: {
  visible: boolean;
  action: (formulaire: FormData) => Promise<void>;
}) {
  return (
    <section className="panneau" data-test="visibilite-classement">
      <TitrePanneau icone={visible ? Eye : EyeOff}>{T.visibiliteTitre}</TitrePanneau>
      <p className="mt-1 text-sm font-semibold text-texte" data-test="etat-visibilite">
        {visible ? T.visibiliteEtatOui : T.visibiliteEtatNon}
      </p>
      <p className="mt-1 text-xs text-texte/80">{T.visibiliteAide}</p>
      <form action={action} className="mt-3">
        <input type="hidden" name="visible" value={visible ? "non" : "oui"} />
        <button
          type="submit"
          className={visible ? "bouton-secondaire w-full" : "bouton-principal w-full"}
          data-test="changer-visibilite"
        >
          {visible ? T.visibiliteNon : T.visibiliteOui}
        </button>
      </form>
    </section>
  );
}
