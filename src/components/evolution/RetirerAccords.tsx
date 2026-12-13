import { Lock } from "@/components/Pictos";

import { ErreurDeLAdresse } from "@/components/MessagesEtat";
import { TitrePanneau } from "@/components/TitrePanneau";
import { consentirAuPartage } from "@/lib/joueurs/actions";
import { enregistrerAccordNomPublic } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.acces.retirerAccords;

/** Les accords que le joueur a donnés, et qu'il peut donc retirer. */
export type AccordsDonnes = {
  joueurId: string;
  /** Son nom dans l'espace supporter (D86). */
  nomPublic: boolean;
  /** Le partage de sa carte de résultats (D36). */
  partage: boolean;
};

/**
 * Dans `/evolution?onglet=profil`, quand le responsable a fermé XI Évolution :
 * retirer un accord reste possible (RGPD, D104). Le donner, non.
 */
export function RetirerAccords({
  accords,
  erreur,
  enregistre,
}: {
  accords: AccordsDonnes;
  erreur?: string | undefined;
  enregistre: boolean;
}) {
  return (
    <section className="panneau mt-4" id="accord-supporter" data-test="retirer-accords">
      <TitrePanneau icone={Lock} teinte="turquoise">{T.titre}</TitrePanneau>
      <ErreurDeLAdresse code={erreur} />
      {enregistre ? (
        <p className="message-succes mt-3 text-sm" role="status">
          {textes.supporter.accordEnregistre}
        </p>
      ) : null}
      {accords.nomPublic || accords.partage ? (
        <p className="mt-2 text-xs text-texte/80">{T.aide}</p>
      ) : null}

      {accords.nomPublic ? (
        <form action={enregistrerAccordNomPublic} className="mt-3">
          <input type="hidden" name="joueurId" value={accords.joueurId} />
          <input type="hidden" name="accord" value="0" />
          <button type="submit" className="bouton-secondaire w-full" data-test="retirer-nom-public">
            {T.nomPublic}
          </button>
        </form>
      ) : null}

      {accords.partage ? (
        <form action={consentirAuPartage} className="mt-3">
          <input type="hidden" name="joueurId" value={accords.joueurId} />
          <input type="hidden" name="accepte" value="0" />
          <input type="hidden" name="retour" value="profil" />
          <button type="submit" className="bouton-secondaire w-full" data-test="retirer-partage">
            {T.partage}
          </button>
        </form>
      ) : null}
    </section>
  );
}
