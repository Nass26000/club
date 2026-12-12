import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { KpiInfo } from "@/components/KpiInfo";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { estStaff } from "@/lib/club/roles";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import {
  formaterDate,
  libelleGroupe,
  libelleStatutJournee,
  libelleTypeJournee,
  libelleVersion,
} from "@/lib/affichage";
import { lireJournee } from "@/lib/evaluation/depot";
import { rapportsDeLaJournee, type BlocRapport } from "@/lib/evaluation/fiche";
import { mesureDeLAtelier, resultatCollectif } from "@/lib/evaluation/rapport";
import type { Journee } from "@/lib/evaluation/types";
import { formaterNombre, type LectureProgression } from "@/lib/metier";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreRapport };
export const dynamic = "force-dynamic";

const COULEUR_PROGRESSION: Record<LectureProgression, string> = {
  progres: "text-accent",
  recul: "text-erreur",
  incertain: "text-incertain",
};

/**
 * E12 — le rapport d'une journée.
 *
 * Ce que chacun y voit est décidé par la base : le staff voit les mesures de
 * ses équipes, un joueur ne voit que les siennes et seulement une fois la
 * journée publiée. L'écran ne filtre rien — il met en forme ce qui lui arrive.
 */
export default async function PageRapport({ params }: { params: Promise<{ id: string }> }) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("evaluations");

  const { id } = await params;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) return <Cadre><BasePasAJour /></Cadre>;
  if (clubId === null) redirect("/accueil");
  const staff = estStaff(contexte.active?.role);

  let journee: Journee | null = null;
  let blocs: BlocRapport[] = [];
  let souci: unknown = null;

  try {
    journee = await lireJournee(id, clubId);
    if (journee !== null) blocs = await rapportsDeLaJournee(clubId, journee);
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) return <Cadre><MessageErreur souci={souci} /></Cadre>;
  if (journee === null) {
    return (
      <Cadre>
        <p className="panneau text-sm text-secondaire" data-test="journee-introuvable">
          {textes.journees.introuvable}
        </p>
      </Cadre>
    );
  }

  // Un ⓘ par notion sur l'écran (D106) : sur le premier atelier, la première
  // ligne qui la montre, pas répété sur chaque joueur.
  const blocMediane = blocs.findIndex((bloc) => resultatCollectif(bloc.lignes).mediane !== null);
  const premiereMesure = premiereLigne(blocs, (ligne) => ligne.valeur !== null);
  const premierRang = premiereLigne(
    blocs,
    (ligne) => ligne.valeur !== null && ligne.rang !== null
  );
  const premiereLecture = premiereLigne(
    blocs,
    (ligne) => ligne.valeur !== null && ligne.progression !== null
  );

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
          {staff
            ? `${textes.journees.brouillonAide} ${libelleStatutJournee(journee.statut)}`
            : textes.rapport.pasEncorePublie}
        </p>
      )}

      <Link
        href={`/evaluations/${journee.id}/rapport/csv`}
        className="bouton-secondaire w-full"
        data-test="exporter-csv"
        download
        prefetch={false}
      >
        {textes.rapport.exporter}
      </Link>

      {blocs.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucune-mesure">
          {textes.rapport.aucuneMesure}
        </p>
      ) : (
        blocs.map((bloc, indexBloc) => (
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
                    {mesureDeLAtelier(ensemble.mediane, bloc.atelier)}
                  </p>
                  <p className="mt-1 text-xs text-secondaire">
                    {textes.rapport.mediane}
                    {indexBloc === blocMediane ? <KpiInfo id="evaluation.mediane" /> : null}
                  </p>

                  {ensemble.medianeAvant === null ? null : (
                    <p className="mt-2 text-sm text-secondaire" data-test="mediane-avant">
                      {textes.rapport.medianeAvant} :{" "}
                      {mesureDeLAtelier(ensemble.medianeAvant, bloc.atelier)}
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
              {bloc.lignes.map((ligne, indexLigne) => (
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
                        {mesureDeLAtelier(ligne.valeur, bloc.atelier)}
                        {estIci(premiereMesure, indexBloc, indexLigne) ? (
                          <KpiInfo id="evaluation.erreurType" />
                        ) : null}
                      </p>

                      {ligne.rang === null ? (
                        <p className="mt-2 text-xs text-secondaire" data-test="rang-indisponible">
                          {textes.rapport.rangIndisponible}
                        </p>
                      ) : (
                        <p className="mt-2 text-sm text-secondaire" data-test="rang">
                          {textes.rapport.rang}
                          {estIci(premierRang, indexBloc, indexLigne) ? (
                            <KpiInfo id="evaluation.rang" />
                          ) : null}{" "}
                          {formaterNombre(ligne.rang)}{" "}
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
                          className={`mt-2 text-sm ${COULEUR_PROGRESSION[ligne.progression]}`}
                          data-test="progression"
                        >
                          {textes.rapport[ligne.progression]}
                          {estIci(premiereLecture, indexBloc, indexLigne) ? (
                            <KpiInfo id="evaluation.lecture" />
                          ) : null}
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
                    className="-mb-3 block py-3 text-sm text-accent underline"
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

type Place = { bloc: number; ligne: number } | null;

/** La première ligne du rapport (atelier, joueur) qui remplit `test`. */
function premiereLigne(
  blocs: readonly BlocRapport[],
  test: (ligne: BlocRapport["lignes"][number]) => boolean
): Place {
  for (const [bloc, { lignes }] of blocs.entries()) {
    const ligne = lignes.findIndex(test);
    if (ligne !== -1) return { bloc, ligne };
  }
  return null;
}

function estIci(place: Place, bloc: number, ligne: number): boolean {
  return place !== null && place.bloc === bloc && place.ligne === ligne;
}

function Cadre({ children, sousTitre }: { children: React.ReactNode; sousTitre?: string }) {
  return (
    <CadreEvaluations
      titre={textes.rapport.titre}
      sousTitre={sousTitre ?? textes.rapport.sousTitreCollectif}
    >
      {children}
    </CadreEvaluations>
  );
}
