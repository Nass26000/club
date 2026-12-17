import { Lock, Trash2 } from "@/components/Pictos";

import { TitrePanneau } from "@/components/TitrePanneau";
import { changerMaVisibilite, effacerMaQueteAction } from "@/lib/quete/actions";
import { EffacerCoursesTelephone } from "@/components/quete/course/EffacerCoursesTelephone";
import { EffacerSanteTelephone } from "@/components/sante/EffacerSanteTelephone";
import { textes } from "@/textes/fr";

const T = textes.acces.effacerFerme;

/** Ce que le joueur peut encore faire d'un module fermé (RGPD, D84). */
export type Effacements = {
  /** Des données XI Quête à effacer. */
  quete: boolean;
  /** Il apparaît nommé au classement : il peut s'en retirer. */
  classement: boolean;
  /**
   * Le module Santé est fermé : son suivi vit dans le téléphone (D122), le
   * serveur ne sait pas s'il y en a un ; le téléphone le dit lui-même.
   */
  sante: boolean;
  /**
   * XI Quête est fermé : les courses à pied vivent dans le téléphone (D131),
   * le téléphone dit lui-même s'il en garde.
   */
  courses: boolean;
};

/** Le retour d'une action (`?effacement=`), traduit. */
const MESSAGES: Readonly<Record<string, string>> = {
  quete: T.queteEffacee,
  sante: T.santeEffacee,
  classement: T.retireClassement,
  echec: T.echec,
};

/**
 * Dans `/evolution?onglet=profil` : effacer ses données d'un module que le
 * responsable a fermé (XI Quête, Santé), avec la même confirmation que dans
 * le module. Les actions appelées sont permises module fermé (`retrait`).
 */
export function EffacerModulesFermes({
  effacements,
  effacement,
  santeTelephone = null,
  coursesTelephone = null,
}: {
  effacements: Effacements;
  effacement?: string | undefined;
  /** La clé du suivi Santé dans ce téléphone (D122) et le jour de Paris. */
  santeTelephone?: { compte: string; club: string; aujourdhui: string } | null;
  /** La clé des courses à pied dans ce téléphone (D131). */
  coursesTelephone?: { compte: string; club: string } | null;
}) {
  const message = effacement === undefined ? undefined : MESSAGES[effacement];
  const rien =
    !effacements.quete && !effacements.classement && !effacements.sante && !effacements.courses;
  if (rien && message === undefined) return null;

  return (
    <section className="panneau mt-4" data-test="effacer-modules-fermes">
      <TitrePanneau icone={Lock} teinte="turquoise">
        {T.titre}
      </TitrePanneau>
      {message === undefined ? null : (
        <p
          role="status"
          className={`mt-2 text-sm ${effacement === "echec" ? "text-erreur" : "text-accent"}`}
          data-test="effacement-message"
        >
          {message}
        </p>
      )}
      {rien ? null : <p className="mt-2 text-xs text-texte/80">{T.aide}</p>}

      {effacements.classement ? (
        <form action={changerMaVisibilite} className="mt-3">
          <input type="hidden" name="visible" value="non" />
          <input type="hidden" name="retour" value="profil" />
          <button
            type="submit"
            className="bouton-secondaire w-full"
            data-test="retirer-classement-ferme"
          >
            {T.retirerClassement}
          </button>
        </form>
      ) : null}

      {effacements.quete ? (
        <Confirmer
          libelle={T.quete}
          aide={textes.quete.effacerAide}
          confirmer={textes.quete.effacerConfirmer}
          action={effacerMaQueteAction}
          dataTest="effacer-quete-ferme"
        />
      ) : null}

      {effacements.sante && santeTelephone !== null ? (
        <EffacerSanteTelephone {...santeTelephone} libelle={T.sante} />
      ) : null}

      {effacements.courses && coursesTelephone !== null ? (
        <EffacerCoursesTelephone {...coursesTelephone} libelle={T.courses} />
      ) : null}
    </section>
  );
}

/** La même confirmation que dans le module : ouvrir, lire, confirmer. */
function Confirmer({
  libelle,
  aide,
  confirmer,
  action,
  dataTest,
}: {
  libelle: string;
  aide: string;
  confirmer: string;
  action: (formulaire: FormData) => Promise<void>;
  dataTest: string;
}) {
  return (
    <details className="mt-3" data-test={dataTest}>
      <summary className="-my-3 cursor-pointer py-3 text-sm text-texte/80 underline underline-offset-4">
        {libelle}
      </summary>
      <p className="mt-2 text-xs text-texte/80">{aide}</p>
      <form action={action} className="mt-3">
        <input type="hidden" name="confirmation" value="oui" />
        <input type="hidden" name="retour" value="profil" />
        <button
          type="submit"
          className="bouton-secondaire w-full text-erreur"
          data-test={`confirmer-${dataTest}`}
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {confirmer}
        </button>
      </form>
    </details>
  );
}
