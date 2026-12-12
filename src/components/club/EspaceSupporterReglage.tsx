import { Clapperboard, Megaphone } from "@/components/Pictos";
import Link from "next/link";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import type { EtatValidation } from "@/lib/club/validation";
import { basculerEspaceSupporter, demanderValidationClub } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.supporter;
const V = textes.validationClub;

/**
 * Paramètres → Espace supporter (D86), pour le responsable : publier ou
 * retirer la page lisible sans compte, ce qui devient public et ce qui reste
 * interne, et le lien à partager. Un club pas encore publié demande d'abord sa
 * validation (D112). La base vérifie le rôle et la validation.
 */
export function EspaceSupporterReglage({
  publieLe,
  validation,
  lien,
  message,
}: {
  /** La date de publication ; null = pas publié ; "pas-a-jour" sans la 0017. */
  publieLe: string | null | "pas-a-jour";
  validation: EtatValidation;
  lien: string;
  message?: "publie" | "retire" | "demande";
}) {
  // Déjà publié, déjà validé, ou base d'avant la 0027 : rien à demander.
  const aValider =
    publieLe === null && validation !== "pas-a-jour" && validation.valideLe === null ? validation : null;
  return (
    <section className="panneau mb-4" id="espace-supporter" data-test="section-espace-supporter">
      <TitrePanneau icone={Megaphone}>{T.parametresTitre}</TitrePanneau>
      {publieLe === "pas-a-jour" ? (
        <p className="message-attention mt-3 text-sm" data-test="supporter-pas-a-jour">
          {T.pasAJour}
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-secondaire">{T.parametresAide}</p>
          <p className="mt-3 text-xs text-texte/85">{T.devientPublic}</p>
          <p className="mt-1 text-xs text-secondaire">{T.resteInterne}</p>
          {message === undefined ? null : (
            <p className="message-succes mt-3 text-sm" role="status" data-test="supporter-confirme">
              {message === "publie" ? T.publieConfirme : message === "retire" ? T.depublieConfirme : V.demandeEnvoyee}
            </p>
          )}
          <p className="mt-3 text-sm" data-test="etat-supporter">
            <span className={publieLe === null ? "text-secondaire" : "font-semibold text-accent"}>
              {publieLe === null ? T.nonPublie : T.publie}
            </span>
            {publieLe === null ? null : (
              <span className="text-xs text-secondaire"> · {formaterHorodatage(publieLe)}</span>
            )}
          </p>
          {publieLe === null ? null : (
            <p className="mt-2 text-xs break-all text-secondaire">
              {T.lienAPartager}{" "}
              <a href={lien} className="text-accent underline underline-offset-4" data-test="lien-supporter">
                {lien}
              </a>
            </p>
          )}
          <Link
            href="/club/shorts"
            className="mt-1 -mb-2 flex min-h-11 items-center gap-2 text-sm text-accent underline underline-offset-4"
            data-test="lien-shorts"
          >
            <Clapperboard className="size-4" aria-hidden="true" />
            {T.shortsGerer}
          </Link>
          {aValider !== null ? (
            aValider.demandeeLe !== null ? (
              <p className="message-attention mt-3 text-sm" data-test="validation-en-attente">
                {V.enAttente(formaterHorodatage(aValider.demandeeLe))}
              </p>
            ) : (
              <form action={demanderValidationClub} className="mt-3 space-y-2">
                <p className="text-xs text-secondaire">{V.aDemander}</p>
                <BoutonEnvoi libelle={V.demander} dataTest="demander-validation" />
              </form>
            )
          ) : (
            <form action={basculerEspaceSupporter} className="mt-3">
              <input type="hidden" name="publie" value={publieLe === null ? "1" : "0"} />
              <button
                type="submit"
                className={publieLe === null ? "bouton-principal" : "bouton-secondaire w-full"}
                data-test="basculer-supporter"
              >
                {publieLe === null ? T.publier : T.depublier}
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
