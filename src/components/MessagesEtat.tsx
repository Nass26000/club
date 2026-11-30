import { estCodeErreurBase } from "@/lib/club/erreurs";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

/** Les messages d'état que presque chaque écran répète, avec leurs `data-test`. */

function classes(base: string, enPlus: string | undefined): string {
  return enPlus === undefined ? base : `${base} ${enPlus}`;
}

/** Une migration manque : l'écran le dit en orange au lieu de planter. */
export function BasePasAJour({ className }: { className?: string }) {
  return (
    <p className={classes("message-attention", className)} data-test="base-pas-a-jour">
      {textes.erreurs.basePasAJour}
    </p>
  );
}

/** Le souci rencontré en lisant la base, traduit pour l'écran. */
export function MessageErreur({ souci, className }: { souci: unknown; className?: string }) {
  return (
    <p className={classes("message-erreur", className)} data-test="message-erreur">
      {messageErreur(souci)}
    </p>
  );
}

/** Le code d'erreur renvoyé dans l'adresse par une action (`?erreur=…`), s'il est connu. */
export function ErreurDeLAdresse({ code, className = "mb-4" }: { code: unknown; className?: string }) {
  if (!estCodeErreurBase(code)) return null;
  return (
    <p className={classes("message-erreur", className)} data-test="message-erreur">
      {messageErreurBase(code)}
    </p>
  );
}
