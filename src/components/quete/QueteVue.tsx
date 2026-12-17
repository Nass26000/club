import {
  BookOpen,
  ChartColumn,
  Dumbbell,
  Lock,
  Swords,
  Trophy,
  UserRound,
} from "@/components/Pictos";

import { CadreEcran, EnTeteModule, type Onglet } from "@/components/EnTeteModule";
import { BasePasAJour } from "@/components/MessagesEtat";
import { dansLaListe } from "@/lib/forme";
import { etatQuete } from "@/lib/quete/calculs";
import type { LectureClassement } from "@/lib/quete/depot";
import type { IssueQuete } from "@/lib/quete/operations";
import { PERIODES_QUETE, type PeriodeQuete, statistiquesQuete } from "@/lib/quete/statistiques";
import {
  type DonneesQuete,
  RANGS_QUETE,
  type RangQuete,
  SECTIONS_CLES,
  type SectionCle,
} from "@/lib/quete/types";
import { textes } from "@/textes/fr";

import { CarteRang } from "./CarteRang";
import { OngletAujourdhui } from "./OngletAujourdhui";
import { OngletClassement } from "./OngletClassement";
import { OngletExercices } from "./OngletExercices";
import { OngletGuide } from "./OngletGuide";
import { OngletProgression } from "./OngletProgression";
import { OngletStatistiques } from "./OngletStatistiques";

const T = textes.quete;

/** L'ordre demandé par Nassim (D127) : Quête, Statistiques, Profil, Classement. */
export const ONGLETS_QUETE = [
  "aujourdhui",
  "statistiques",
  "progression",
  "classement",
  "exercices",
  "guide",
] as const;
export type OngletQuete = (typeof ONGLETS_QUETE)[number];
export const estOngletQuete = dansLaListe(ONGLETS_QUETE);
export const estSectionQuete = dansLaListe(SECTIONS_CLES);
export const estRangQuete = dansLaListe(RANGS_QUETE);
export const estPeriodeQuete = dansLaListe(PERIODES_QUETE);

const ICONES = {
  aujourdhui: Swords,
  statistiques: ChartColumn,
  classement: Trophy,
  progression: UserRound,
  exercices: Dumbbell,
  guide: BookOpen,
};

/**
 * Les onglets proposés : tous au joueur ; classement, exercices et guide au
 * staff (D80). La Santé n'est plus un onglet : c'est un module, `/sante` (D124).
 */
export function ongletsDisponibles(
  estJoueur: boolean,
  attente: boolean
): readonly OngletQuete[] {
  if (estJoueur) return ONGLETS_QUETE;
  return attente ? ["exercices", "guide"] : ["classement", "exercices", "guide"];
}

/** L'onglet affiché : celui demandé s'il est proposé, sinon le premier. */
export function ongletAffiche(
  demande: string | undefined,
  disponibles: readonly OngletQuete[]
): OngletQuete {
  return estOngletQuete(demande) && disponibles.includes(demande)
    ? demande
    : (disponibles[0] ?? "exercices");
}

export type ActionsQuete = {
  valider: (formulaire: FormData) => Promise<void>;
  repos: (formulaire: FormData) => Promise<void>;
  annuler: (formulaire: FormData) => Promise<void>;
  commencer: (formulaire: FormData) => Promise<void>;
  refaireTest: (formulaire: FormData) => Promise<void>;
  /** Tout effacer, sur demande (RGPD). */
  effacer: (formulaire: FormData) => Promise<void>;
  /** Apparaître (ou non) avec son nom et sa photo dans le classement (D80). */
  visibilite: (formulaire: FormData) => Promise<void>;
};

export type ParametresQuete = {
  onglet?: string;
  /** Onglet Statistiques (D127) : jour, semaine ou mois. */
  periode?: string;
  section?: string;
  rang?: string;
  reprise?: string;
  equipe?: string;
  categorie?: string;
  issue?: string;
  erreur?: string;
};

const MESSAGES_ISSUE: Partial<Record<IssueQuete, { texte: string; erreur: boolean }>> = {
  valide: { texte: T.queteValidee, erreur: false },
  repos: { texte: T.enregistre, erreur: false },
  commence: { texte: T.enregistre, erreur: false },
  test: { texte: T.enregistre, erreur: false },
  efface: { texte: T.effaceFait, erreur: false },
  visible: { texte: T.classement.visibleFait, erreur: false },
  masque: { texte: T.classement.masqueFait, erreur: false },
  "deja-validee": { texte: T.erreurs.dejaValidee, erreur: true },
  "repos-deja-pris": { texte: T.erreurs.reposDejaPris, erreur: true },
  "repos-hors-fenetre": { texte: T.erreurs.reposHorsFenetre, erreur: true },
  "test-invalide": { texte: T.erreurs.testInvalide, erreur: true },
  "base-pas-a-jour": { texte: textes.erreurs.basePasAJour, erreur: true },
};

/**
 * XI Quête (D79), la même vue pour la vraie page et la maquette.
 * - `joueur` : ses données (privées), ses actions ; `null` pour le staff, qui
 *   ne voit que les exercices et le guide, jamais la quête d'un joueur.
 */
export function QueteVue({
  joueur,
  parametres,
  base,
  avant,
  attente = false,
  classement = null,
}: {
  joueur: {
    donnees: DonneesQuete;
    actions: ActionsQuete;
    aujourdhui: string;
    /** La clé de ses courses dans son téléphone (D131) : un compte, un club. */
    cleCourses: string;
  } | null;
  parametres: ParametresQuete;
  base: string;
  /** Ce qui s'affiche entre l'en-tête et le contenu (le bandeau de la maquette). */
  avant?: React.ReactNode;
  /** Un joueur dont la quête attend la migration 0013 : exercices et guide seulement. */
  attente?: boolean;
  /** Le classement, lu seulement quand son onglet est affiché (D80). */
  classement?: LectureClassement | null;
}) {
  const disponibles = ongletsDisponibles(joueur !== null, attente);
  const actif = ongletAffiche(parametres.onglet, disponibles);
  const onglets: Onglet[] = disponibles.map((cle) => ({
    libelle: T.onglets[cle],
    href: `${base}?onglet=${cle}`,
    actif: cle === actif,
    icone: ICONES[cle],
  }));
  const section: SectionCle | null = estSectionQuete(parametres.section)
    ? parametres.section
    : null;
  const rang: RangQuete | null = estRangQuete(parametres.rang) ? parametres.rang : null;
  const etat = joueur === null ? null : etatQuete(joueur.donnees, joueur.aujourdhui);
  const periode: PeriodeQuete = estPeriodeQuete(parametres.periode)
    ? parametres.periode
    : "jour";
  const titreOnglet =
    actif === "statistiques" || actif === "progression" || actif === "classement"
      ? T.titresOnglets[actif]
      : null;
  const issue = MESSAGES_ISSUE[parametres.issue as IssueQuete];
  const erreur =
    parametres.erreur === undefined
      ? null
      : parametres.erreur === "reserve-joueur"
        ? T.erreurs.reserveJoueur
        : parametres.erreur === "BASE_PAS_A_JOUR"
          ? textes.erreurs.basePasAJour
          : T.erreurs.enregistrement;

  return (
    <CadreEcran>
      <EnTeteModule
        module={T.module}
        sousTitre={joueur === null && !attente ? T.sousTitreStaff : T.sousTitre}
        onglets={onglets}
      />
      {avant}

      {erreur === null ? null : (
        <p className="message-erreur mb-4" role="alert" data-test="erreur-quete">
          {erreur}
        </p>
      )}
      {issue === undefined ? null : (
        <p
          className={`${issue.erreur ? "message-erreur" : "message-succes"} mb-4`}
          role={issue.erreur ? "alert" : "status"}
          data-test="issue-quete"
        >
          {issue.texte}
        </p>
      )}

      {titreOnglet === null ? null : (
        <div className="fenetre-entete mb-4">
          <h2 className="fenetre-titre" data-test="titre-onglet-quete">
            {titreOnglet}
          </h2>
        </div>
      )}

      {actif === "classement" ? null : joueur === null && attente ? null : joueur === null ? (
        <p
          className="verre mb-4 flex items-start gap-2 p-3 text-xs text-texte/85"
          data-test="quete-staff"
        >
          <Lock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          {T.priveStaff}
        </p>
      ) : (
        <>
          {actif !== "progression" || joueur.donnees.profil === null || etat === null ? null : (
            <CarteRang etat={etat} />
          )}
          <p
            className="mt-2 mb-4 flex items-center gap-1.5 text-[0.7rem] text-secondaire"
            data-test="quete-privee"
          >
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            {T.prive}
          </p>
        </>
      )}

      <div data-test={`contenu-quete-${actif}`}>
        {actif === "statistiques" && joueur !== null && etat !== null ? (
          <OngletStatistiques
            stats={statistiquesQuete(
              joueur.donnees,
              etat.xpParJour,
              joueur.aujourdhui,
              periode
            )}
            base={base}
          />
        ) : null}
        {actif === "aujourdhui" && joueur !== null ? (
          <OngletAujourdhui
            donnees={joueur.donnees}
            aujourdhui={joueur.aujourdhui}
            actions={joueur.actions}
            base={base}
            cleCourses={joueur.cleCourses}
            repriseAcceptee={parametres.reprise === "oui"}
          />
        ) : null}
        {actif === "classement" && classement !== null ? (
          classement.etat === "base-pas-a-jour" ? (
            <BasePasAJour />
          ) : (
            <OngletClassement
              donnees={classement.donnees}
              lienFiches={base.startsWith("/demo") ? null : "/joueurs"}
              estJoueur={joueur !== null}
            />
          )
        ) : null}
        {actif === "progression" && joueur !== null && etat !== null ? (
          <OngletProgression
            etat={etat}
            donnees={joueur.donnees}
            aujourdhui={joueur.aujourdhui}
            actionTest={joueur.donnees.profil === null ? null : joueur.actions.refaireTest}
            actionEffacer={joueur.actions.effacer}
            actionVisibilite={joueur.actions.visibilite}
            cleCourses={joueur.cleCourses}
          />
        ) : null}
        {actif === "exercices" ? (
          <OngletExercices
            base={base}
            section={section}
            rang={rang}
            palier={
              joueur === null || joueur.donnees.profil === null ? null : (etat?.palier ?? null)
            }
          />
        ) : null}
        {actif === "guide" ? <OngletGuide /> : null}
      </div>
    </CadreEcran>
  );
}
