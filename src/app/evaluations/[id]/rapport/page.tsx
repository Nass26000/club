import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { lireClubActif } from "@/lib/club/session";
import {
  formaterDate,
  libelleGroupe,
  libelleStatutJournee,
  libelleTypeJournee,
  libelleVersion,
} from "@/lib/affichage";
import {
  estStaffDuClub,
  lireJournee,
  listerAteliers,
  listerJoueursDeLAtelier,
  listerMesuresDuProtocole,
  listerTentatives,
} from "@/lib/evaluation/depot";
import {
  construireRapport,
  resultatCollectif,
  trierRapport,
  type LigneRapport,
} from "@/lib/evaluation/rapport";
import { joueurDansLeGroupe, type Atelier, type Journee } from "@/lib/evaluation/types";
import { formaterMesure, formaterNombre } from "@/lib/metier";
import { messageErreur } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreRapport };
export const dynamic = "force-dynamic";

type Bloc = {
  atelier: Atelier;
  lignes: LigneRapport[];
};

/**
 * E12 — le rapport d'une journée.
 *
 * Ce que chacun y voit est décidé par la base : le staff voit les mesures de
 * ses équipes, un joueur ne voit que les siennes et seulement une fois la
 * journée publiée. L'écran ne filtre rien — il met en forme ce qui lui arrive.
 */
export default async function PageRapport({ params }: { params: Promise<{ id: string }> }) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { id } = await params;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let journee: Journee | null = null;
  let blocs: Bloc[] = [];
  let estStaff = false;
  let souci: unknown = null;

  try {
    journee = await lireJournee(id, clubId);
    estStaff = await estStaffDuClub(clubId);
    if (journee !== null) {
      const lue = journee;
      const ateliers = await listerAteliers(id);
      const effectif = await listerJoueursDeLAtelier(clubId);

      blocs = await Promise.all(
        ateliers.map(async (atelier) => {
          const tentatives = await listerTentatives(atelier.id);
          const historique = await listerMesuresDuProtocole(atelier.protocoleId);
          const concernes = effectif.filter((joueur) =>
            joueurDansLeGroupe(joueur.postes, atelier.groupe)
          );

          const lignes = construireRapport(
            concernes.map((joueur) => ({
              id: joueur.id,
              nom: joueur.nom,
              numero: joueur.numero,
              equipeId: joueur.equipeId,
            })),
            tentatives.map((tentative) => ({
              joueurId: tentative.joueurId,
              valeur: tentative.valeurBrute,
              valide: tentative.valide,
            })),
            historique,
            {
              sens: atelier.sens,
              erreurType: atelier.erreurType,
              journeeId: lue.id,
              dateJournee: lue.date,
              erreurTypeMesuree: atelier.erreurTypeMesuree,
            }
          );

          return { atelier, lignes: trierRapport(lignes) };
        })
      );
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }
  if (journee === null) {
    return (
      <Cadre>
        <p className="panneau text-sm text-secondaire" data-test="journee-introuvable">
          {textes.journees.introuvable}
        </p>
      </Cadre>
    );
  }

  return (
    <Cadre
      sousTitre={`${journee.libelle} · ${formaterDate(journee.date)} · ${libelleTypeJournee(
        journee.type
      )}`}
    >
      {journee.statut === "publiee" ? null : (
        <p className="message-attention mb-4" data-test="pas-encore-publie">
          {/* Deux lecteurs, deux phrases : « les joueurs ne voient rien » est
              écrite pour un éducateur, et n'a aucun sens pour un joueur. */}
          {estStaff
            ? `${textes.journees.brouillonAide} ${libelleStatutJournee(journee.statut)}`
            : textes.rapport.pasEncorePublie}
        </p>
      )}

      <Link
        href={`/evaluations/${journee.id}/rapport/csv`}
        className="bouton-secondaire w-full"
        data-test="exporter-csv"
        prefetch={false}
      >
        {textes.rapport.exporter}
      </Link>

      {blocs.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucune-mesure">
          {textes.rapport.aucuneMesure}
        </p>
      ) : (
        blocs.map((bloc) => (
          <section key={bloc.atelier.id} className="mt-6" data-test="bloc-rapport">
            <h2 className="text-base" data-test="nom-atelier">
              {bloc.atelier.protocoleNom}
            </h2>
            <p className="mt-1 text-sm text-secondaire">
              {libelleVersion(bloc.atelier.protocoleVersion)} ·{" "}
              {libelleGroupe(bloc.atelier.groupe)}
            </p>
            {bloc.atelier.erreurTypeMesuree ? null : (
              <p className="mt-2 text-xs text-incertain" data-test="erreur-type-estimee">
                {textes.protocoles.erreurTypeEstimeeAide}
              </p>
            )}

            {(() => {
              const ensemble = resultatCollectif(bloc.lignes);
              if (ensemble.mediane === null) return null;
              return (
                <section className="panneau mt-3" data-test="resultat-collectif">
                  <h3 className="text-sm font-semibold text-texte">
                    {textes.rapport.titreCollectif}
                  </h3>
                  <p className="mesure mt-2 text-2xl" data-test="mediane">
                    {formaterMesure(
                      ensemble.mediane,
                      bloc.atelier.unite,
                      bloc.atelier.erreurType,
                      bloc.atelier.decimales
                    )}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">{textes.rapport.mediane}</p>

                  {ensemble.medianeAvant === null ? null : (
                    <p className="mt-2 text-sm text-secondaire" data-test="mediane-avant">
                      {textes.rapport.medianeAvant} :{" "}
                      {formaterMesure(
                        ensemble.medianeAvant,
                        bloc.atelier.unite,
                        bloc.atelier.erreurType,
                        bloc.atelier.decimales
                      )}
                    </p>
                  )}

                  <p className="mt-2 text-sm text-secondaire" data-test="joueurs-mesures">
                    {formaterNombre(ensemble.mesures)} {textes.rapport.joueursMesuresLigne} ·{" "}
                    {formaterNombre(ensemble.mesuresAuxDeuxDates)} {textes.rapport.auxDeuxDates}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">{textes.rapport.auxDeuxDatesAide}</p>
                </section>
              );
            })()}

            <ul className="mt-3 space-y-3">
              {bloc.lignes.map((ligne) => (
                <li key={ligne.joueurId} className="panneau" data-test="ligne-rapport">
                  <p className="font-semibold text-texte" data-test="nom-joueur">
                    {ligne.numero === null ? "" : `${formaterNombre(ligne.numero)} · `}
                    {ligne.nom}
                  </p>

                  {ligne.valeur === null ? (
                    <p className="mt-2 text-sm text-secondaire" data-test="non-evalue">
                      {textes.rapport.nonEvalue}
                    </p>
                  ) : (
                    <>
                      <p className="mesure mt-2" data-test="valeur-mesure">
                        {formaterMesure(
                          ligne.valeur,
                          bloc.atelier.unite,
                          bloc.atelier.erreurType,
                          bloc.atelier.decimales
                        )}
                      </p>

                      {ligne.rang === null ? (
                        <p className="mt-2 text-xs text-secondaire" data-test="rang-indisponible">
                          {textes.rapport.rangIndisponible}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-secondaire" data-test="rang">
                          {textes.rapport.rang} {formaterNombre(ligne.rang)}{" "}
                          {textes.rapport.sur} {formaterNombre(ligne.effectif)}
                          {ligne.exAequo ? ` · ${textes.rapport.exAequo}` : ""}
                        </p>
                      )}
                      {ligne.exAequo ? (
                        <p className="mt-1 text-xs text-secondaire">
                          {textes.rapport.exAequoAide}
                        </p>
                      ) : null}

                      {ligne.progression === null ? (
                        <p className="mt-2 text-xs text-secondaire" data-test="pas-de-progression">
                          {ligne.dateComparaison === null
                            ? textes.rapport.premiereMesure
                            : textes.protocoles.erreurTypeEstimeeAide}
                        </p>
                      ) : (
                        <p
                          className={`mt-2 text-sm ${
                            ligne.progression === "progres"
                              ? "text-accent"
                              : ligne.progression === "recul"
                                ? "text-erreur"
                                : "text-incertain"
                          }`}
                          data-test="progression"
                        >
                          {ligne.progression === "progres"
                            ? textes.rapport.progres
                            : ligne.progression === "recul"
                              ? textes.rapport.recul
                              : textes.rapport.incertain}
                          {ligne.ecart === null
                            ? ""
                            : ` · ${formaterNombre(ligne.ecart, bloc.atelier.decimales)} ${
                                bloc.atelier.unite
                              }`}
                        </p>
                      )}
                      {ligne.progression === "incertain" ? (
                        <p className="mt-1 text-xs text-secondaire">
                          {textes.rapport.incertainAide}
                        </p>
                      ) : null}
                    </>
                  )}

                  <Link
                    href={`/joueurs/${ligne.joueurId}`}
                    className="mt-3 block text-sm text-accent underline"
                    data-test="voir-fiche"
                  >
                    {textes.rapport.voirFiche}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </Cadre>
  );
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/evaluations" className="text-sm text-secondaire underline">
          {textes.journees.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.rapport.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">
          {sousTitre ?? textes.rapport.sousTitreCollectif}
        </p>
      </header>
      {children}
    </main>
  );
}
