import { Search, Shield } from "@/components/Pictos";
import type { Metadata } from "next";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { RejoindreSupporter, SupporterPasAJour } from "@/components/supporter/Garde";
import { TitrePanneau } from "@/components/TitrePanneau";
import { suivreClubAction } from "@/lib/supporter/actions";
import { exigerConnexion } from "@/lib/modules/acces";
import { listerClubsPublics, lireMonSuivi } from "@/lib/supporter/depot";
import type { ClubPublic } from "@/lib/supporter/types";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporter };
export const dynamic = "force-dynamic";

const T = textes.supporter;

type Parametres = { q?: string | string[]; erreur?: string | string[] };

function premier(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

/** Sans accents ni majuscules, pour chercher « montelimar » comme « Montélimar ». */
function simplifier(texte: string): string {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/**
 * « Choisir son club » (D87) : les clubs qui ont publié leur espace. Le choix
 * est gardé dans le compte du supporter (`suivre_club`), pas dans le navigateur.
 */
export default async function PageChoisirClub({ searchParams }: { searchParams: Promise<Parametres> }) {
  const brut = await searchParams;
  const parametres = { q: premier(brut.q), erreur: premier(brut.erreur) };
  await exigerConnexion("/supporter/choisir", { espace: "supporter" });
  const suivi = await lireMonSuivi();
  if (suivi === "pas-a-jour") return <SupporterPasAJour />;
  if (suivi === "non") return <RejoindreSupporter erreur={parametres.erreur} />;

  let clubs: ClubPublic[] | "pas-a-jour";
  try {
    clubs = await listerClubsPublics();
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }
  if (clubs === "pas-a-jour") return <SupporterPasAJour />;

  const recherche = simplifier((parametres.q ?? "").slice(0, 60));
  const trouves =
    recherche === ""
      ? clubs
      : clubs.filter((club) => simplifier(`${club.nom} ${club.ville}`).includes(recherche));
  // Un club suivi qui n'est plus dans la liste a fermé son espace.
  const plusPublie = suivi.clubId !== null && !clubs.some((club) => club.id === suivi.clubId);

  return (
    <Cadre>
      <ErreurDeLAdresse code={parametres.erreur} />
      {plusPublie ? (
        <p className="message-attention mb-4 text-sm" data-test="club-plus-publie">
          {T.clubPlusPublie}
        </p>
      ) : null}
      <section className="panneau">
        <TitrePanneau icone={Shield}>{T.choisirTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.choisirAide}</p>
        <form action="/supporter/choisir" method="get" className="mt-3 flex gap-2" role="search">
          <label htmlFor="q" className="sr-only">
            {T.rechercher}
          </label>
          <input
            id="q"
            name="q"
            className="champ min-w-0 flex-1"
            placeholder={T.rechercherAide}
            maxLength={60}
            defaultValue={parametres.q ?? ""}
            data-test="recherche-club"
          />
          <button type="submit" className="bouton-secondaire shrink-0 px-3" aria-label={T.rechercher}>
            <Search className="size-4" aria-hidden="true" />
          </button>
        </form>

        {clubs.length === 0 ? (
          <p className="mt-4 text-sm text-secondaire" data-test="aucun-club-public">
            {T.aucunClub}
          </p>
        ) : trouves.length === 0 ? (
          <p className="mt-4 text-sm text-secondaire">{T.aucunResultat}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {trouves.map((club) => (
              <li key={club.id}>
                <form action={suivreClubAction} className="verre flex items-center justify-between gap-3 p-3">
                  <input type="hidden" name="clubId" value={club.id} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-texte" data-test="club-public">
                      {club.nom}
                    </span>
                    {club.ville === "" ? null : (
                      <span className="block text-xs text-secondaire">{club.ville}</span>
                    )}
                  </span>
                  <button type="submit" className="bouton-principal w-auto shrink-0 px-3 text-sm" data-test="suivre-club">
                    {T.suivre}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={T.choisirTitre} sousTitre={T.accroche} retour={{ libelle: T.titre, href: "/supporter" }} />
      {children}
    </CadreEcran>
  );
}
