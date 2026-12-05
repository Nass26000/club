"use client";

import { useActionState } from "react";

import { Megaphone, Shirt, UserCog } from "@/components/Pictos";
import { connexionAutoAction, type EtatConnexionAuto } from "@/lib/comptes/actions-essai";
import { PROFILS_ESSAI, type ComptesRenseignes, type ProfilEssai } from "@/lib/comptes/essai";
import { estCodeErreurCompte } from "@/lib/comptes/erreurs";
import { messageErreurCompte } from "@/lib/messages";
import { textes } from "@/textes/fr";

const T = textes.connexion;

const ICONES: Record<ProfilEssai, typeof UserCog> = {
  staff: UserCog,
  joueur: Shirt,
  supporter: Megaphone,
};

function message(code: NonNullable<EtatConnexionAuto["erreur"]>): string {
  if (estCodeErreurCompte(code)) return messageErreurCompte(code);
  return T.autoErreurs[code];
}

/**
 * Onglet « Auto » (D95) : un bouton par profil, qui connecte au compte d'essai
 * renseigné dans `.env.local`. TEMPORAIRE, développement seulement. L'écran ne
 * reçoit que « renseigné ou non », jamais un e-mail ni un mot de passe.
 */
export function ConnexionAuto({ comptes }: { comptes: ComptesRenseignes }) {
  const [etat, agir, enCours] = useActionState(connexionAutoAction, { erreur: null });
  return (
    <div className="space-y-3" data-test="connexion-auto">
      <p className="text-xs text-secondaire">{T.autoTitre}</p>
      {PROFILS_ESSAI.map((profil) => {
        const Icone = ICONES[profil];
        const renseigne = comptes[profil];
        return (
          <form key={profil} action={agir}>
            <input type="hidden" name="profil" value={profil} />
            <button
              type="submit"
              className="bouton-principal"
              disabled={!renseigne || enCours}
              data-test={`auto-${profil}`}
            >
              <Icone className="size-4" aria-hidden="true" />
              {T.autoProfils[profil]}
            </button>
            {renseigne ? null : (
              <p className="mt-1 text-center text-xs text-secondaire">{T.autoNonRenseigne}</p>
            )}
          </form>
        );
      })}
      {enCours ? <p className="text-center text-xs text-secondaire">{T.enCours}</p> : null}
      {etat.erreur !== null ? (
        <p className="message-erreur" role="alert" data-test="erreur">
          {message(etat.erreur)}
        </p>
      ) : null}
    </div>
  );
}
