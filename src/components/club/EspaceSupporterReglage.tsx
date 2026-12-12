import { Clapperboard, Megaphone } from "@/components/Pictos";
import Link from "next/link";

import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import { basculerEspaceSupporter } from "@/lib/supporter/actions";
import { textes } from "@/textes/fr";

const T = textes.supporter;

/**
 * Paramètres → Espace supporter (D86), pour le responsable : publier ou
 * retirer la page lisible sans compte, ce qui devient public et ce qui reste
 * interne, et le lien à partager. La base vérifie le rôle (la RLS de `clubs`).
 */
export function EspaceSupporterReglage({
  publieLe,
  lien,
  message,
}: {
  /** La date de publication ; null = pas publié ; "pas-a-jour" sans la 0017. */
  publieLe: string | null | "pas-a-jour";
  lien: string;
  message?: "publie" | "retire";
}) {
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
              {message === "publie" ? T.publieConfirme : T.depublieConfirme}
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
        </>
      )}
    </section>
  );
}
