import { Megaphone } from "@/components/Pictos";

import { ErreurDeLAdresse } from "@/components/MessagesEtat";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import { enregistrerAccordNomPublic } from "@/lib/supporter/actions";
import type { AccordNomPublic } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

const T = textes.supporter;

/**
 * L'accord du joueur (D86) : son nom peut-il apparaître dans l'espace
 * supporter du club ? Lui seul le donne ou le retire ; avant 15 ans, jamais
 * (la base refuse, l'écran ne le propose pas).
 */
export function AccordSupporter({
  accord,
  erreur,
  enregistre,
}: {
  accord: AccordNomPublic;
  erreur?: string;
  enregistre: boolean;
}) {
  return (
    <section className="panneau mt-4" id="accord-supporter" data-test="accord-supporter">
      <TitrePanneau icone={Megaphone}>{T.accordTitre}</TitrePanneau>
      <ErreurDeLAdresse code={erreur} />
      {enregistre ? (
        <p className="message-succes mt-3 text-sm" role="status">
          {T.accordEnregistre}
        </p>
      ) : null}
      {!accord.quinzeAnsOuPlus && accord.accordLe === null ? (
        <p className="mt-3 text-sm text-secondaire" data-test="accord-trop-jeune">
          {T.accordTropJeune}
        </p>
      ) : (
        <>
          <p className="mt-3 text-sm text-texte/85">{T.accordTexte}</p>
          {accord.accordLe === null ? null : (
            <p className="mt-2 text-xs text-accent" data-test="accord-donne">
              {T.accordDonne(formaterHorodatage(accord.accordLe))}
            </p>
          )}
          <form action={enregistrerAccordNomPublic} className="mt-3">
            <input type="hidden" name="joueurId" value={accord.joueurId} />
            <input type="hidden" name="accord" value={accord.accordLe === null ? "1" : "0"} />
            <button
              type="submit"
              className={accord.accordLe === null ? "bouton-principal" : "bouton-secondaire w-full"}
              data-test="basculer-accord"
            >
              {accord.accordLe === null ? T.accordOui : T.accordRetirer}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
