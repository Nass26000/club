import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BoutonEnvoi } from "@/components/BoutonEnvoi";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { UserRound } from "@/components/Pictos";
import { TitrePanneau } from "@/components/TitrePanneau";
import { libellePostes } from "@/lib/affichage";
import { lireClubActif } from "@/lib/club/session";
import { choisirMaFicheAction } from "@/lib/joueurs/actions";
import { lireFichesAChoisir, type FicheAChoisir } from "@/lib/joueurs/depot";
import { maFiche } from "@/lib/sante/depot";
import { exigerConnexion } from "@/lib/modules/acces";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreQuiEsTu };
export const dynamic = "force-dynamic";

const T = textes.quiEsTu;

/**
 * « Qui es-tu ? » (D135) : un joueur qui vient de rejoindre le club, et dont
 * le compte n'est encore relié à aucune fiche, choisit la sienne parmi les
 * fiches libres. Reliée tout de suite ; la base vérifie tout et journalise
 * (migration 0033). Ce n'est pas un module : c'est l'entrée dans le club.
 */
export default async function PageQuiEsTu({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  await exigerConnexion("/qui-es-tu");
  const { clubId, contexte } = await lireClubActif();
  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  // Seul un joueur du club choisit une fiche ; la base le refuserait de toute façon.
  if (clubId === null || contexte.active?.role !== "joueur") redirect("/accueil");

  // Déjà relié à sa fiche : rien à choisir, retour à son espace (hors du
  // try : le renvoi de Next.js passe par une exception).
  if ((await maFiche(clubId)) !== null) redirect("/accueil");

  let fiches: FicheAChoisir[];
  try {
    fiches = await lireFichesAChoisir(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
      </Cadre>
    );
  }

  const { erreur } = await searchParams;

  return (
    <Cadre>
      <ErreurDeLAdresse code={erreur} />

      {fiches.length === 0 ? (
        <section className="panneau" data-test="qui-es-tu-vide">
          <p className="text-texte">{T.vide}</p>
          <p className="mt-1 text-sm text-secondaire">{T.videAide}</p>
          <Link href="/accueil" className="bouton-secondaire mt-4 w-full">
            {T.accueil}
          </Link>
        </section>
      ) : (
        <section className="panneau" data-test="qui-es-tu-liste">
          <TitrePanneau icone={UserRound}>{T.titreListe}</TitrePanneau>
          <ul className="mt-3 space-y-3">
            {fiches.map((fiche) => {
              const nom = `${fiche.prenom} ${fiche.nom}`;
              return (
                <li key={fiche.id} data-test="fiche-a-choisir">
                  <details>
                    <summary className="flex cursor-pointer items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-texte">{nom}</span>
                        <span className="block text-xs text-secondaire">
                          {libellePostes(fiche.postes)}
                          {fiche.numero === null ? "" : ` · ${T.numero} ${fiche.numero}`}
                        </span>
                      </span>
                      <span className="bouton-secondaire shrink-0" data-test="cest-moi">
                        {T.cestMoi}
                      </span>
                    </summary>
                    <div className="pb-2">
                      <p className="mt-2 text-texte">{T.confirmer(nom)}</p>
                      <p className="mt-1 text-xs text-secondaire">{T.confirmerAide}</p>
                      <form action={choisirMaFicheAction} className="mt-3">
                        <input type="hidden" name="joueurId" value={fiche.id} />
                        <BoutonEnvoi libelle={T.oui} dataTest="confirmer-cest-moi" />
                      </form>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
          <Link
            href="/accueil?fiche=plus-tard"
            className="bouton-secondaire mt-4 w-full"
            data-test="pas-dans-la-liste"
          >
            {T.pasDansLaListe}
          </Link>
          <p className="mt-2 text-xs text-secondaire">{T.pasDansLaListeAide}</p>
        </section>
      )}
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={T.titre} sousTitre={T.intro} />
      {children}
    </CadreEcran>
  );
}
