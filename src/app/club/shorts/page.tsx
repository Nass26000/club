import { Clapperboard, Heart, Upload } from "@/components/Pictos";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { EnvoiShort } from "@/components/shorts/EnvoiShort";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import { lireClubActif } from "@/lib/club/session";
import { retirerShortAction } from "@/lib/shorts/actions";
import { listerShortsDuClub } from "@/lib/shorts/depot";
import type { ShortDuClub } from "@/lib/shorts/types";
import { personneConnectee } from "@/lib/supabase/serveur";
import { lirePublication } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreShorts };
export const dynamic = "force-dynamic";

const T = textes.shorts;

/**
 * Les Shorts du club (D89), réservés au responsable : envoyer une vidéo pour
 * l'espace supporter, voir combien de « j'aime » elle a, la retirer.
 * Le renvoi d'un autre rôle est un confort : la base refuse de toute façon.
 */
export default async function PageShorts({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; message?: string }>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");
  const { erreur, message } = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <CadreEcran>
        <EnTeteModule module={T.titre} />
        <BasePasAJour className="mt-4" />
      </CadreEcran>
    );
  }
  if (clubId === null || !estResponsable) redirect("/accueil");

  let shorts: ShortDuClub[] | "pas-a-jour";
  let publieLe: string | null | "pas-a-jour";
  try {
    [shorts, publieLe] = await Promise.all([listerShortsDuClub(clubId), lirePublication(clubId)]);
  } catch (souci) {
    return (
      <CadreEcran>
        <EnTeteModule module={T.titre} sousTitre={T.sousTitre} />
        <MessageErreur souci={souci} />
      </CadreEcran>
    );
  }

  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} sousTitre={T.sousTitre} />
      <ErreurDeLAdresse code={erreur} />
      {message === "retire" ? (
        <p className="message-succes mb-4 text-sm" role="status" data-test="short-retire">
          {T.retire}
        </p>
      ) : null}
      {shorts === "pas-a-jour" ? (
        <p className="message-attention text-sm" data-test="shorts-pas-a-jour">
          {T.pasAJour}
        </p>
      ) : (
        <>
          <p className="mb-4 text-sm text-secondaire">{T.aide}</p>
          {publieLe === null ? (
            <p className="message-attention mb-4 text-sm" data-test="shorts-non-publie">
              {T.pasPublie}
            </p>
          ) : null}
          <section className="panneau mb-4" data-test="section-envoi-short">
            <TitrePanneau icone={Upload}>{T.envoyerTitre}</TitrePanneau>
            <EnvoiShort />
          </section>
          <section className="panneau mb-4" data-test="liste-shorts">
            <TitrePanneau icone={Clapperboard}>{T.listeTitre}</TitrePanneau>
            {shorts.length === 0 ? (
              <p className="mt-3 text-sm text-secondaire" data-test="aucun-short">
                {T.aucun}
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {shorts.map((short) => (
                  <LigneShort key={short.id} short={short} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </CadreEcran>
  );
}

function LigneShort({ short }: { short: ShortDuClub }) {
  return (
    <li className="verre flex items-center gap-3 p-3" data-test="short-du-club">
      {short.adresse === null ? (
        <span className="flex h-24 w-14 shrink-0 items-center justify-center rounded-lg bg-fond/50">
          <Clapperboard className="size-5 text-secondaire" aria-hidden="true" />
        </span>
      ) : (
        <video
          src={short.adresse}
          className="h-24 w-14 shrink-0 rounded-lg bg-fond object-cover"
          preload="metadata"
          muted
          playsInline
          controls={false}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm text-texte">
          {short.enLigneLe === null ? T.envoiInacheve : T.enLigneLe(formaterHorodatage(short.enLigneLe))}
        </p>
        <p className="mt-1 flex items-center gap-1 text-xs text-secondaire" data-test="jaime-du-club">
          <Heart className="size-3.5" aria-hidden="true" />
          {T.nombreJaime(short.jaime)}
        </p>
      </div>
      <form action={retirerShortAction}>
        <input type="hidden" name="id" value={short.id} />
        <button
          type="submit"
          className="bouton-secondaire w-auto shrink-0 px-3 text-sm"
          data-test="retirer-short"
        >
          {T.retirer}
        </button>
      </form>
    </li>
  );
}
