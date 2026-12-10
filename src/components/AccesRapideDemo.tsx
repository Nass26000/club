"use client";

import { useFormStatus } from "react-dom";

import { ouvrirSessionDemo } from "@/lib/comptes/actions-demo";
import type { ProfilDemo } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

const T = textes.acces.demo;

const PROFILS: readonly (readonly [ProfilDemo, string])[] = [
  ["admin", T.admin],
  ["coach", T.coach],
  ["joueur", T.joueur],
  ["supporter", T.supporter],
];

function BoutonProfil({ libelle, actif }: { libelle: string; actif: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className="bouton-secondaire w-full"
      disabled={!actif || pending}
      aria-busy={pending}
    >
      {pending ? T.enCours : libelle}
    </button>
  );
}

/**
 * L'accès rapide de démonstration (D105), sous le formulaire de connexion.
 * Rendu seulement quand `accesRapideActif()` (la page le décide côté
 * serveur) ; `motDePassePresent` est un booléen calculé par le serveur, jamais
 * le mot de passe lui-même.
 */
export function AccesRapideDemo({
  motDePassePresent,
  echec = false,
  absent = false,
}: {
  motDePassePresent: boolean;
  echec?: boolean;
  /** Retour de l'action (`?demo=absent`) : les comptes ne sont pas encore créés. */
  absent?: boolean;
}) {
  return (
    <section
      className="panneau mt-4"
      data-test="acces-rapide"
      aria-labelledby="acces-rapide-titre"
    >
      <h2 id="acces-rapide-titre" className="text-base text-texte">
        {T.titre}
      </h2>
      <p className="mt-1 text-xs text-secondaire">{T.aide}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {PROFILS.map(([profil, libelle]) => (
          <form key={profil} action={ouvrirSessionDemo} data-test={`demo-${profil}`}>
            <input type="hidden" name="profil" value={profil} />
            <BoutonProfil libelle={libelle} actif={motDePassePresent} />
          </form>
        ))}
      </div>
      {absent ? (
        <p className="message-erreur mt-2 text-sm" role="alert" data-test="demo-absent">
          {T.pasEncoreCrees}
        </p>
      ) : !motDePassePresent ? (
        <p className="mt-2 text-xs text-secondaire" data-test="demo-comptes-absents">
          {T.comptesAbsents}
        </p>
      ) : null}
      {echec ? (
        <p className="message-erreur mt-2 text-sm" role="alert" data-test="demo-echec">
          {T.echec}
        </p>
      ) : null}
    </section>
  );
}
