import { Search, Shield } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { MessageErreur } from "@/components/MessagesEtat";
import { PiedSupporter } from "@/components/supporter/PiedSupporter";
import { TitrePanneau } from "@/components/TitrePanneau";
import { choisirClub } from "@/lib/supporter/actions";
import { COOKIE_CLUB_FAVORI, lireIdentifiantClub } from "@/lib/supporter/calculs";
import { listerClubsPublics } from "@/lib/supporter/depot";
import type { ClubPublic } from "@/lib/supporter/types";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporter };
export const dynamic = "force-dynamic";

const T = textes.supporter;

type Parametres = { q?: string | string[]; choisir?: string | string[] };

/** Sans accents ni majuscules, pour chercher « montelimar » comme « Montélimar ». */
function simplifier(texte: string): string {
  return texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/**
 * L'espace supporter (D86), sans compte : « Choisir son club ». Le club choisi
 * est retenu dans un cookie (un identifiant de club, rien d'autre) ; la
 * visite suivante mène directement à lui.
 */
export default async function PageSupporter({ searchParams }: { searchParams: Promise<Parametres> }) {
  const brut = await searchParams;
  // Un paramètre répété (?q=a&q=b) arrive en tableau : on garde le premier.
  const parametres = {
    q: Array.isArray(brut.q) ? brut.q[0] : brut.q,
    choisir: Array.isArray(brut.choisir) ? brut.choisir[0] : brut.choisir,
  };
  const favori = lireIdentifiantClub((await cookies()).get(COOKIE_CLUB_FAVORI)?.value);
  if (favori !== null && parametres.choisir !== "1" && parametres.q === undefined) {
    redirect(`/supporter/${favori}`);
  }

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
  if (clubs === "pas-a-jour") {
    return (
      <Cadre>
        <p className="message-attention text-sm" data-test="supporter-pas-a-jour">
          {T.pasAJour}
        </p>
      </Cadre>
    );
  }

  const recherche = simplifier((parametres.q ?? "").slice(0, 60));
  const trouves =
    recherche === ""
      ? clubs
      : clubs.filter((club) => simplifier(`${club.nom} ${club.ville}`).includes(recherche));

  return (
    <Cadre>
      <section className="panneau">
        <TitrePanneau icone={Shield}>{T.choisirTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.choisirAide}</p>
        <form action="/supporter" method="get" className="mt-3 flex gap-2" role="search">
          <input type="hidden" name="choisir" value="1" />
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
                <form action={choisirClub} className="verre flex items-center justify-between gap-3 p-3">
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
      <PiedSupporter />
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} sousTitre={T.accroche} retour={{ libelle: T.titre, href: "/supporter?choisir=1" }} />
      {children}
    </CadreEcran>
  );
}
