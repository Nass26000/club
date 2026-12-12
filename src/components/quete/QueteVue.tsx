import { BookOpen, Dumbbell, HeartPulse, Lock, Swords, TrendingUp, Trophy } from "@/components/Pictos";

import { CadreEcran, EnTeteModule, type Onglet } from "@/components/EnTeteModule";
import { BasePasAJour } from "@/components/MessagesEtat";
import { type ActionsSante, OngletSante } from "@/components/sante/OngletSante";
import { dansLaListe } from "@/lib/forme";
import { etatQuete } from "@/lib/quete/calculs";
import type { LectureClassement } from "@/lib/quete/depot";
import type { IssueQuete } from "@/lib/quete/operations";
import type { LectureSante } from "@/lib/sante/depot";
import type { AccesSante } from "@/lib/sante/types";
import { type DonneesQuete, RANGS_QUETE, type RangQuete, SECTIONS_CLES, type SectionCle } from "@/lib/quete/types";
import { textes } from "@/textes/fr";

import { CarteRang } from "./CarteRang";
import { OngletAujourdhui } from "./OngletAujourdhui";
import { OngletClassement } from "./OngletClassement";
import { OngletExercices } from "./OngletExercices";
import { OngletGuide } from "./OngletGuide";
import { OngletProgression } from "./OngletProgression";

const T = textes.quete;

export const ONGLETS_QUETE = [
  "aujourdhui",
  "classement",
  "sante",
  "progression",
  "exercices",
  "guide",
] as const;
export type OngletQuete = (typeof ONGLETS_QUETE)[number];
export const estOngletQuete = dansLaListe(ONGLETS_QUETE);
export const estSectionQuete = dansLaListe(SECTIONS_CLES);
export const estRangQuete = dansLaListe(RANGS_QUETE);

const ICONES = {
  aujourdhui: Swords,
  classement: Trophy,
  sante: HeartPulse,
  progression: TrendingUp,
  exercices: Dumbbell,
  guide: BookOpen,
};

/**
 * Les onglets proposés : tous au joueur ; classement, exercices et guide au
 * staff (D80) — jamais l'onglet Santé, qui est au joueur seul (D83). Le module
 * Santé fermé par le responsable (D104), son onglet disparaît aussi :
 * `santeOuverte` est calculé côté serveur (registre des modules).
 */
export function ongletsDisponibles(
  estJoueur: boolean,
  attente: boolean,
  santeOuverte = true
): readonly OngletQuete[] {
  if (estJoueur) return santeOuverte ? ONGLETS_QUETE : ONGLETS_QUETE.filter((cle) => cle !== "sante");
  return attente ? ["exercices", "guide"] : ["classement", "exercices", "guide"];
}

/** L'onglet affiché : celui demandé s'il est proposé, sinon le premier. */
export function ongletAffiche(
  demande: string | undefined,
  disponibles: readonly OngletQuete[]
): OngletQuete {
  return estOngletQuete(demande) && disponibles.includes(demande) ? demande : (disponibles[0] ?? "exercices");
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
  section?: string;
  rang?: string;
  reprise?: string;
  equipe?: string;
  categorie?: string;
  /** Onglet Santé : « pas » ouvre la saisie des pas du jour (D83). */
  saisir?: string;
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
  sante = null,
  santeOuverte = true,
}: {
  joueur: {
    donnees: DonneesQuete;
    actions: ActionsQuete;
    aujourdhui: string;
  } | null;
  parametres: ParametresQuete;
  base: string;
  /** Ce qui s'affiche entre l'en-tête et le contenu (le bandeau de la maquette). */
  avant?: React.ReactNode;
  /** Un joueur dont la quête attend la migration 0013 : exercices et guide seulement. */
  attente?: boolean;
  /** Le classement, lu seulement quand son onglet est affiché (D80). */
  classement?: LectureClassement | null;
  /** Le suivi santé du joueur, lu seulement quand son onglet est affiché (D83). */
  sante?: {
    lecture: LectureSante;
    actions: ActionsSante;
    tailleFiche: number | null;
    /** Ouvert à 15 ans et plus, avec une fiche reliée (D84). */
    acces: AccesSante;
    /** La clé de l'IA est posée sur ce serveur : la photo peut être estimée (D84). */
    estimationBranchee: boolean;
  } | null;
  /** Le module Santé est ouvert à ce joueur (D104) ; fermé, son onglet disparaît. */
  santeOuverte?: boolean;
}) {
  const disponibles = ongletsDisponibles(joueur !== null, attente, santeOuverte);
  const actif = ongletAffiche(parametres.onglet, disponibles);
  const onglets: Onglet[] = disponibles.map((cle) => ({
    libelle: T.onglets[cle],
    href: `${base}?onglet=${cle}`,
    actif: cle === actif,
    icone: ICONES[cle],
  }));
  const section: SectionCle | null = estSectionQuete(parametres.section) ? parametres.section : null;
  const rang: RangQuete | null = estRangQuete(parametres.rang) ? parametres.rang : null;
  const etat = joueur === null ? null : etatQuete(joueur.donnees, joueur.aujourdhui);
  const issue = MESSAGES_ISSUE[parametres.issue as IssueQuete];
  const erreur =
    parametres.erreur === undefined
      ? null
      : parametres.erreur === "reserve-joueur"
        ? T.erreurs.reserveJoueur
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

      {actif === "classement" || actif === "sante" ? null : joueur === null && attente ? null : joueur === null ? (
        <p className="verre mb-4 flex items-start gap-2 p-3 text-xs text-texte/85" data-test="quete-staff">
          <Lock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
          {T.priveStaff}
        </p>
      ) : (
        <>
          {joueur.donnees.profil === null || etat === null ? null : <CarteRang etat={etat} />}
          <p className="mt-2 mb-4 flex items-center gap-1.5 text-[0.7rem] text-secondaire" data-test="quete-privee">
            <Lock className="size-3.5 shrink-0" aria-hidden="true" />
            {T.prive}
          </p>
        </>
      )}

      <div data-test={`contenu-quete-${actif}`}>
        {actif === "aujourdhui" && joueur !== null ? (
          <OngletAujourdhui
            donnees={joueur.donnees}
            aujourdhui={joueur.aujourdhui}
            actions={joueur.actions}
            base={base}
            repriseAcceptee={parametres.reprise === "oui"}
          />
        ) : null}
        {actif === "classement" && classement !== null ? (
          classement.etat === "base-pas-a-jour" ? (
            <BasePasAJour />
          ) : (
            <OngletClassement
              donnees={classement.donnees}
              lienFiches={base.startsWith("/demo") ? "/demo/joueurs" : "/joueurs"}
              estJoueur={joueur !== null}
            />
          )
        ) : null}
        {actif === "sante" && joueur !== null && sante !== null ? (
          sante.lecture.etat === "base-pas-a-jour" ? (
            // Un joueur lit ceci : pas un mot de migration ni de base.
            <p className="panneau mt-4 text-sm text-secondaire" data-test="base-pas-a-jour">
              {textes.sante.bientot}
            </p>
          ) : (
            <OngletSante
              donnees={sante.lecture.donnees}
              aujourdhui={joueur.aujourdhui}
              actions={sante.actions}
              base={base}
              tailleFiche={sante.tailleFiche}
              acces={sante.acces}
              estimationBranchee={sante.estimationBranchee}
              saisirPas={parametres.saisir === "pas"}
              issue={parametres.issue}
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
          />
        ) : null}
        {actif === "exercices" ? (
          <OngletExercices
            base={base}
            section={section}
            rang={rang}
            palier={joueur === null || joueur.donnees.profil === null ? null : (etat?.palier ?? null)}
          />
        ) : null}
        {actif === "guide" ? <OngletGuide /> : null}
      </div>
    </CadreEcran>
  );
}
