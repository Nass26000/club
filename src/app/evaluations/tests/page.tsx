import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { KpiInfo } from "@/components/KpiInfo";
import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { BoutonEnvoi } from "@/components/entrainement/BoutonEnvoi";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { estStaff } from "@/lib/club/roles";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { formaterNombre } from "@/lib/metier";
import { formaterDate, libelleMethode, libelleSens, libelleVersion } from "@/lib/affichage";
import {
  annulerUneMesure,
  creerLaVersionSuivante,
  lancerUneMesure,
  noterErreurTypeMesuree,
  publierUneMesure,
  retirerProtocole,
} from "@/lib/evaluation/actions";
import {
  listerEntraineurs,
  listerMesuresEnCours,
  listerProtocoles,
  protocolesUtilises,
} from "@/lib/evaluation/depot";
import { entraineursPourMesurer, type MesureEnCours } from "@/lib/evaluation/mesurer";
import type { Protocole } from "@/lib/evaluation/types";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreProtocoles };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string; mesure?: string };

/** Évaluations, onglet « Tests » : les tests du club (EVAL-F02, D74). */
export default async function PageProtocoles({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  const { personne } = await exigerModule("evaluations", { suite: "/evaluations/tests" });

  const parametres = await searchParams;
  const { clubId, contexte, estResponsable } = await lireClubActif();

  if (contexte.basePasAJour) return <Cadre><BasePasAJour /></Cadre>;
  if (clubId === null) redirect("/accueil");

  // Écran d'organisation : la base refuserait de toute façon, mais un joueur
  // n'a rien à faire devant un formulaire qui finira par un refus.
  if (!estStaff(contexte.active?.role)) redirect("/accueil");

  let protocoles: Protocole[] = [];
  let utilises = new Set<string>();
  let enCours: MesureEnCours[] = [];
  let entraineurs: { userId: string; nom: string }[] = [];
  let basePasAJour = false;
  let souci: unknown = null;

  try {
    const lu = await listerProtocoles(clubId);
    protocoles = lu.protocoles;
    basePasAJour = lu.basePasAJour;
    if (!basePasAJour) {
      [utilises, enCours, entraineurs] = await Promise.all([
        protocolesUtilises(clubId),
        listerMesuresEnCours(clubId),
        // Seul le responsable lance une mesure (il nomme l'évaluateur, D48).
        estResponsable ? listerEntraineurs(clubId) : Promise.resolve([]),
      ]);
    }
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) return <Cadre><MessageErreur souci={souci} /></Cadre>;
  if (basePasAJour) return <Cadre><BasePasAJour /></Cadre>;

  return (
    <Cadre>
      {parametres.enregistre === "1" ? (
        <p className="panneau mb-4 text-sm text-accent" data-test="enregistre">
          {textes.fiche.enregistre}
        </p>
      ) : null}

      <MessageMesure code={parametres.mesure} />
      <ErreurDeLAdresse code={parametres.erreur} />

      <MesuresEnCours mesures={enCours} estResponsable={estResponsable} />

      <Link href="/evaluations/tests/nouveau" className="bouton-principal" data-test="nouveau-protocole">
        {textes.protocoles.nouveau}
      </Link>

      {protocoles.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucun-protocole">
          {textes.protocoles.aucun}
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {protocoles.map((protocole, index) => {
            /*
             * Ce qui décide, c'est « ce test a-t-il SERVI », pas le drapeau
             * `verrouille` — c'est ce que regarde la base. L'écran branché sur
             * le drapeau n'offrait jamais la version suivante ni l'erreur type
             * mesurée, et offrait à la place « Modifier » et « Supprimer », que
             * la base refusait. Exactement l'inverse de ce qu'il fallait.
             */
            const ferme = protocole.verrouille || utilises.has(protocole.id);
            return (
            <li key={protocole.id} className="panneau" data-test="ligne-protocole">
              <p className="font-semibold text-texte" data-test="nom-protocole">
                {protocole.nom}
              </p>
              <p className="mt-1 text-sm text-secondaire">
                {libelleVersion(protocole.version)} · {protocole.dimension} · {protocole.unite}
              </p>
              <p className="mt-1 text-sm text-secondaire">
                {libelleSens(protocole.sens)} · {libelleMethode(protocole.methode)} ·{" "}
                {formaterNombre(protocole.nbTentatives)} {textes.saisie.tentatives}
              </p>

              <p className="mt-3 text-sm" data-test="erreur-type">
                {protocole.erreurTypeMesuree
                  ? textes.protocoles.erreurTypeMesuree
                  : textes.protocoles.erreurTypeEstimee}
                {/* Un ⓘ par écran (D106) : sur le premier test de la liste. */}
                {index === 0 ? <KpiInfo id="evaluation.erreurType" /> : null}
                {" : ± "}
                {formaterNombre(protocole.erreurType, protocole.decimales)} {protocole.unite}
              </p>
              {protocole.erreurTypeMesuree ? null : (
                <p className="mt-1 text-xs text-incertain" data-test="erreur-type-estimee">
                  {textes.protocoles.erreurTypeEstimeeAide}
                </p>
              )}

              {protocole.remplacePar === null ? null : (
                <p className="mt-2 text-xs text-secondaire" data-test="remplace-par">
                  {textes.protocoles.remplacePar}
                </p>
              )}

              {estResponsable && protocole.remplacePar === null ? (
                <FormulaireMesurer
                  protocoleId={protocole.id}
                  entraineurs={entraineursPourMesurer(entraineurs, personne.id)}
                  moi={personne.id}
                />
              ) : null}

              {ferme ? (
                <>
                  <p className="message-attention mt-3" data-test="protocole-verrouille">
                    {textes.protocoles.verrouilleAide}
                  </p>

                  {protocole.remplacePar === null ? (
                    <form action={creerLaVersionSuivante} className="mt-3">
                      <input type="hidden" name="protocoleId" value={protocole.id} />
                      <button
                        type="submit"
                        className="bouton-secondaire w-full"
                        data-test="nouvelle-version"
                      >
                        {textes.protocoles.nouvelleVersion}
                      </button>
                    </form>
                  ) : null}

                  {protocole.erreurTypeMesuree ? null : (
                    <form action={noterErreurTypeMesuree} className="mt-4">
                      <input type="hidden" name="protocoleId" value={protocole.id} />
                      <h3 className="text-sm font-semibold text-texte">
                        {textes.protocoles.titreMesurerErreur}
                      </h3>
                      <p className="mt-1 text-xs text-secondaire">
                        {textes.protocoles.mesurerErreurAide}
                      </p>
                      <label className="etiquette mt-2" htmlFor={`erreur-${protocole.id}`}>
                        {textes.protocoles.champErreurType} ({protocole.unite})
                      </label>
                      <input
                        id={`erreur-${protocole.id}`}
                        name="erreurType"
                        type="text"
                        inputMode="decimal"
                        className="champ"
                        defaultValue={formaterNombre(protocole.erreurType, protocole.decimales)}
                      />
                      <button
                        type="submit"
                        className="bouton-secondaire mt-3 w-full"
                        data-test="noter-erreur-type"
                      >
                        {textes.protocoles.mesurerErreur}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className="mt-3 flex gap-3">
                  <Link
                    href={`/evaluations/tests/nouveau?id=${protocole.id}`}
                    className="bouton-secondaire flex-1"
                    data-test="modifier-protocole"
                  >
                    {textes.protocoles.modifier}
                  </Link>
                  <form action={retirerProtocole} className="flex-1">
                    <input type="hidden" name="protocoleId" value={protocole.id} />
                    <button
                      type="submit"
                      className="bouton-secondaire w-full"
                      data-test="supprimer-protocole"
                    >
                      {textes.protocoles.supprimer}
                    </button>
                  </form>
                </div>
              )}
            </li>
            );
          })}
        </ul>
      )}
    </Cadre>
  );
}

const MESSAGES_MESURE: Record<string, string> = {
  lancee: textes.protocoles.mesureLancee,
  publiee: textes.protocoles.mesurePubliee,
  annulee: textes.protocoles.mesureAnnulee,
};

function MessageMesure({ code }: { code: string | undefined }) {
  const message = code === undefined ? undefined : MESSAGES_MESURE[code];
  if (message === undefined) return null;
  return (
    <p className="panneau mb-4 text-sm text-accent" data-test="message-mesure">
      {message}
    </p>
  );
}

/**
 * Les mesures lancées et pas encore publiées (D101). L'évaluateur seul saisit ;
 * le staff publie dès qu'un joueur est mesuré ; le responsable annule une
 * mesure où personne ne l'a encore été.
 */
function MesuresEnCours({
  mesures,
  estResponsable,
}: {
  mesures: readonly MesureEnCours[];
  estResponsable: boolean;
}) {
  if (mesures.length === 0) return null;

  // Publier ou annuler porte sur toute la journée : on compte donc par journée.
  const mesuresParJournee = new Map<string, number>();
  for (const mesure of mesures) {
    mesuresParJournee.set(
      mesure.journeeId,
      (mesuresParJournee.get(mesure.journeeId) ?? 0) + mesure.joueursMesures
    );
  }

  return (
    <section className="panneau mb-4" data-test="mesures-en-cours">
      <h2 className="font-semibold text-texte">{textes.protocoles.enCoursTitre}</h2>
      <p className="mt-1 text-xs text-secondaire">{textes.protocoles.enCoursAide}</p>
      <ul className="mt-3 space-y-3">
        {mesures.map((mesure) => {
          const totalJournee = mesuresParJournee.get(mesure.journeeId) ?? 0;
          return (
            <li
              key={mesure.atelierId}
              className="rounded-xl border border-secondaire/30 p-3"
              data-test="mesure-en-cours"
            >
              <p className="font-semibold text-texte" data-test="mesure-en-cours-test">
                {mesure.protocoleNom}
              </p>
              <p className="mt-1 text-sm text-secondaire">
                {formaterDate(mesure.date)} ·{" "}
                {textes.protocoles.enCoursParQui(
                  mesure.evaluateurId === null ? null : mesure.evaluateurNom ?? ""
                )}
              </p>
              <p className="mt-1 text-sm text-secondaire" data-test="mesure-en-cours-joueurs">
                {textes.protocoles.enCoursJoueurs(mesure.joueursMesures)}
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                {mesure.aMoi ? (
                  <Link
                    href={`/ateliers/${mesure.atelierId}`}
                    className="bouton-principal flex-1"
                    data-test="saisir-mesure"
                  >
                    {textes.protocoles.saisir}
                  </Link>
                ) : null}
                {totalJournee > 0 ? (
                  <form action={publierUneMesure} className="flex-1">
                    <input type="hidden" name="journeeId" value={mesure.journeeId} />
                    <button type="submit" className="bouton-secondaire w-full" data-test="publier-mesure">
                      {textes.protocoles.publierResultats}
                    </button>
                  </form>
                ) : null}
                {estResponsable && totalJournee === 0 ? (
                  <form action={annulerUneMesure} className="flex-1">
                    <input type="hidden" name="journeeId" value={mesure.journeeId} />
                    <button type="submit" className="bouton-secondaire w-full" data-test="annuler-mesure">
                      {textes.protocoles.annulerMesure}
                    </button>
                  </form>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** « Qui mesure ? » puis « Mesurer », pour le responsable, sur chaque test actif. */
function FormulaireMesurer({
  protocoleId,
  entraineurs,
  moi,
}: {
  protocoleId: string;
  entraineurs: readonly { userId: string; nom: string }[];
  moi: string;
}) {
  if (entraineurs.length === 0) {
    return (
      <div className="mt-3" data-test="mesurer-sans-entraineur">
        <p className="message-attention">{textes.protocoles.aucunEntraineur}</p>
        <Link href="/club/parametres" className="bouton-secondaire mt-3 w-full">
          {textes.protocoles.versParametres}
        </Link>
      </div>
    );
  }
  const champ = `qui-mesure-${protocoleId}`;
  return (
    <form action={lancerUneMesure} className="mt-3" data-test="formulaire-mesurer">
      <input type="hidden" name="protocoleId" value={protocoleId} />
      <label className="etiquette" htmlFor={champ}>
        {textes.protocoles.quiMesure}
      </label>
      <select id={champ} name="evaluateurId" className="champ" data-test="qui-mesure">
        {entraineurs.map((entraineur) => (
          <option key={entraineur.userId} value={entraineur.userId}>
            {entraineur.userId === moi
              ? textes.protocoles.moi
              : entraineur.nom || textes.protocoles.entraineurSansNom}
          </option>
        ))}
      </select>
      <p className="mt-1 text-xs text-secondaire">{textes.protocoles.quiMesureAide}</p>
      {/* Bloqué dès le premier appui : pas de seconde mesure par un double appui. */}
      <div className="mt-3">
        <BoutonEnvoi
          libelle={textes.protocoles.mesurer}
          libelleEnCours={textes.protocoles.mesurerEnCours}
          dataTest="mesurer"
        />
      </div>
    </form>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEvaluations onglet="tests" sousTitre={textes.protocoles.sousTitre}>
      {children}
    </CadreEvaluations>
  );
}
