import { Clapperboard, Heart, Plus } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { deplacerShortAction, retirerShortAction } from "@/lib/shorts/actions";
import { listerShortsDuClub } from "@/lib/shorts/depot";
import type { ShortDuClub } from "@/lib/shorts/types";
import { lirePublication } from "@/lib/supporter/depot";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreShorts };
export const dynamic = "force-dynamic";

const T = textes.shorts;

/**
 * Gérer les Shorts du club (D89), réservé au responsable : voir combien de
 * « j'aime » a chaque vidéo, la retirer. Publier se fait depuis le « + » de la
 * page Shorts (D92).
 * Le renvoi d'un autre rôle est un confort : la base refuse de toute façon.
 */
export default async function PageShorts({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; message?: string }>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("shorts-club", { suite: "/club/shorts" });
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
      {message === "deplace" ? (
        <p className="message-succes mb-4 text-sm" role="status" data-test="short-deplace">
          {T.deplace}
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
          {/* Sans la 0023, la base ne rend pas l'onglet de chaque Short (D99). */}
          {shorts.some((short) => short.destination === null) ? (
            <p className="message-attention mb-4 text-sm" data-test="destination-pas-a-jour">
              {T.destinationPasAJour}
            </p>
          ) : null}
          <section className="panneau mb-4" data-test="section-envoi-short">
            <TitrePanneau icone={Plus} teinte="violette">{T.envoyerTitre}</TitrePanneau>
            <p className="mt-2 text-sm text-secondaire">{T.publierDepuisPage}</p>
            <Link href="/shorts?fil=club" className="bouton-principal mt-3" data-test="ouvrir-page-shorts">
              {T.ouvrirPageShorts}
            </Link>
          </section>
          <section className="panneau mb-4" data-test="liste-shorts">
            <TitrePanneau icone={Clapperboard} teinte="violette">{T.listeTitre}</TitrePanneau>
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
        {short.destination === null ? null : (
          <p className="mt-1 text-xs font-semibold text-accent" data-test="onglet-du-short">
            {short.destination === "club" ? T.dansClub : T.dansTous}
          </p>
        )}
        <p className="mt-1 flex items-center gap-1 text-xs text-secondaire" data-test="jaime-du-club">
          <Heart className="size-3.5" aria-hidden="true" />
          {T.nombreJaime(short.jaime)}
        </p>
        {short.destination === null || short.enLigneLe === null ? null : (
          <form action={deplacerShortAction} className="mt-2">
            <input type="hidden" name="id" value={short.id} />
            <input
              type="hidden"
              name="destination"
              value={short.destination === "club" ? "tous" : "club"}
            />
            <button type="submit" className="text-xs text-texte underline underline-offset-4" data-test="deplacer-short">
              {short.destination === "club" ? T.deplacerVersTous : T.deplacerVersClub}
            </button>
          </form>
        )}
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
